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
// 확장자가 다른 대상을 가리키는 링크: Content-Type 은 요청 경로의 확장자를 따른다.
fs.symlinkSync(path.join(root, 'real.txt'), path.join(root, 'alias.html'));
// 읽기 권한이 없는 폴더: realpath 가 ENOENT 가 아닌 오류(EACCES)를 낸다.
fs.mkdirSync(path.join(root, 'locked'));
fs.writeFileSync(path.join(root, 'locked', 'a.html'), 'LOCKED');
fs.chmodSync(path.join(root, 'locked'), 0o000);
// 루트 자체가 심볼릭 링크인 경우
const rootLink = path.join(base, 'proj-link');
fs.symlinkSync(root, rootLink);

let server;
let port;
let linkServer;
let linkPort;
test.before(async () => {
  server = await serveStaticDir(root);
  port = server.address().port;
  linkServer = await serveStaticDir(rootLink);
  linkPort = linkServer.address().port;
});
test.after(() => {
  server.close();
  linkServer.close();
  fs.chmodSync(path.join(root, 'locked'), 0o755);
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

// 경우마다 기대 상태를 하나로 고정한다: 루트 밖에 실제로 있는 파일·링크는 403,
// 없는 파일은 404(POSIX 에서 백슬래시는 구분자가 아니라 파일 이름의 일부다).
for (const [rawPath, expected] of [
  ['/../proj-secret/x.txt', 403],
  ['/%2e%2e/proj-secret/x.txt', 403],
  ['/%2E%2E%2Fproj-secret%2Fx.txt', 403],
  ['/..%5cproj-secret%5cx.txt', process.platform === 'win32' ? 403 : 404],
  ['/../outside/secret.txt', 403],
  ['/link.txt', 403],
  ['/linkdir/secret.txt', 403],
]) {
  test(`루트 밖 파일은 거절한다: ${rawPath} -> ${expected}`, async () => {
    const res = await rawGet(port, rawPath);
    assert.equal(res.status, expected);
    assert.doesNotMatch(res.body, /SECRET/);
  });
}

test('Content-Type 은 링크 대상이 아니라 요청 경로의 확장자로 정한다', async () => {
  const res = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/alias.html' }, (r) => {
      r.resume();
      r.on('end', () => resolve(r));
    }).on('error', reject);
  });
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
});

test('없는 파일이 아닌 다른 오류(권한 거부)는 404 로 숨기지 않는다', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const res = await rawGet(port, '/locked/a.html');
  assert.equal(res.status, 500);
  assert.doesNotMatch(res.body, /LOCKED/);
});

test('루트가 심볼릭 링크여도 안의 정상 파일은 200, 밖을 가리키는 링크는 403', async () => {
  assert.deepEqual(await rawGet(linkPort, '/page.html'), { status: 200, body: 'PAGE' });
  assert.deepEqual(await rawGet(linkPort, '/sub/'), { status: 200, body: 'SUB-INDEX' });
  assert.equal((await rawGet(linkPort, '/link.txt')).status, 403);
  assert.equal((await rawGet(linkPort, '/../proj-secret/x.txt')).status, 403);
});

test('isInsideRoot: 접두사만 같은 형제 폴더·상위·다른 절대 경로는 밖으로 본다', () => {
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj/a/b.html'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj/..a.html'), true);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/proj-secret/x'), false);
  assert.equal(isInsideRoot('/tmp/proj', '/tmp/x'), false);
  assert.equal(isInsideRoot('/tmp/proj', '/etc/passwd'), false);
});
