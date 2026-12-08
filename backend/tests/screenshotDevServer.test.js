// 실행: cd backend && npm test  (= node --test "tests/**/*.test.js")
// 개발 서버 촬영이 끝나면 띄웠던 npm 과 그 아래 서버 프로세스가 모두 꺼지는지 실제로 띄워 확인한다.
// Puppeteer·Chromium 이 설치돼 있어야 한다(backend 의 npm install).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { captureDevServerScreenshot } = require('../src/lib/screenshot');

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

function portOpen(port) {
  return new Promise((resolve) => {
    const sock = net.connect(port, '127.0.0.1');
    sock.on('connect', () => { sock.destroy(); resolve(true); });
    sock.on('error', () => resolve(false));
  });
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test('촬영이 끝나면 개발 서버 프로세스와 포트가 정리된다', { timeout: 120000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirea-devsrv-'));
  const port = await freePort();
  const pidFile = path.join(dir, 'server.pid');
  fs.mkdirSync(path.join(dir, 'node_modules'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
    name: 'devsrv-fixture',
    private: true,
    scripts: { dev: 'node server.js' },
    dependencies: { 'left-pad': '1.3.0' },
  }));
  fs.writeFileSync(path.join(dir, 'server.js'), `
require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
require('http').createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end('<h1>fixture</h1>');
}).listen(${port}, '127.0.0.1', () => console.log('  Local:   http://localhost:${port}/'));
`);
  t.after(() => {
    // 실패했을 때 남은 서버를 확실히 끈다(pid 파일로 이 시험이 띄운 것만).
    if (fs.existsSync(pidFile)) {
      const pid = Number(fs.readFileSync(pidFile, 'utf-8'));
      if (pid && alive(pid)) process.kill(pid, 'SIGKILL');
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const shots = await captureDevServerScreenshot(dir);
  assert.equal(shots.length, 1);
  assert.ok(shots[0].buffer && shots[0].buffer.length > 0, shots[0].error);

  const serverPid = Number(fs.readFileSync(pidFile, 'utf-8'));
  assert.equal(alive(serverPid), false, `server pid ${serverPid} still alive`);
  assert.equal(await portOpen(port), false, `port ${port} still open`);
});
