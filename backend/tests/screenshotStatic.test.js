// 실행: cd backend && npm test  (= node --test "tests/**/*.test.js")
// 정적 HTML 촬영용 서버가 프로젝트 폴더 밖의 파일을 내주지 않는지 실제 HTTP 요청으로 확인한다.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { serveStaticDir, isInsideRoot } = require('../src/lib/screenshot');

// fetch 는 URL 의 ".."·"%2e%2e" 를 정규화해 버리므로 요청 줄을 그대로 보내는 http.request 를 쓴다.
function rawGet(port, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'mirea-static-'));
const root = path.join(base, 'proj');
const sibling = path.join(base, 'proj-secret');
const outside = path.join(base, 'outside');
fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
fs.mkdirSync(sibling);
fs.mkdirSync(outside);
fs.writeFileSync(path.join(root, 'index.html'), 'ROOT-INDEX');
fs.writeFileSync(path.join(root, 'page.html'), 'PAGE');
fs.writeFileSync(path.join(root, 'sub', 'index.html'), 'SUB-INDEX');
fs.writeFileSync(path.join(sibling, 'x.txt'), 'SIBLING-SECRET');
fs.writeFileSync(path.join(outside, 'secret.txt'), 'OUTSIDE-SECRET');
fs.symlinkSync(path.join(outside, 'secret.txt'), path.join(root, 'link.txt'));
fs.symlinkSync(outside, path.join(root, 'linkdir'));
fs.writeFileSync(path.join(root, 'real.txt'), 'REAL');
fs.symlinkSync(path.join(root, 'real.txt'), path.join(root, 'inner-link.txt'));

let server;
let port;
test.before(async () => {
  server = await serveStaticDir(root);
  port = server.address().port;
});
test.after(() => {
  server.close();
  fs.rmSync(base, { recursive: true, force: true });
});

test('루트 안의 정상 파일과 폴더 index.html 은 200 으로 준다', async () => {
  assert.deepEqual(await rawGet(port, '/'), { status: 200, body: 'ROOT-INDEX' });
  assert.deepEqual(await rawGet(port, '/page.html'), { status: 200, body: 'PAGE' });
  assert.deepEqual(await rawGet(port, '/sub/'), { status: 200, body: 'SUB-INDEX' });
  assert.deepEqual(await rawGet(port, '/sub'), { status: 200, body: 'SUB-INDEX' });
  assert.deepEqual(await rawGet(port, '/inner-link.txt'), { status: 200, body: 'REAL' });
  assert.equal((await rawGet(port, '/none.html')).status, 404);
});

for (const rawPath of [
  '/../proj-secret/x.txt',
  '/%2e%2e/proj-secret/x.txt',
  '/%2E%2E%2Fproj-secret%2Fx.txt',
  '/..%5cproj-secret%5cx.txt',
  '/../outside/secret.txt',
  '/link.txt',
  '/linkdir/secret.txt',
]) {
  test(`루트 밖 파일은 거절한다: ${rawPath}`, async () => {
    const res = await rawGet(port, rawPath);
    assert.ok(res.status === 403 || res.status === 404, `status ${res.status}`);
    assert.doesNotMatch(res.body, /SECRET/);
  });
}

test('isInsideRoot: 접두사만 같은 형제 폴더·상위·다른 절대 경로는 밖으로 본다', () => {
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj/a/b.html'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj/..a.html'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj-secret/x'), false);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/x'), false);
  assert.equal(isInsideRoot('/tmp/proj', '/etc/passwd'), false);
});
