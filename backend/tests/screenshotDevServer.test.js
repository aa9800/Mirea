// 실행: cd backend && npm test  (= node --test "tests/**/*.test.js")
// 개발 서버 촬영이 끝나면 띄웠던 npm 과 그 아래 서버 프로세스가 모두 꺼지는지 실제로 띄워 확인한다.
// Puppeteer·Chromium 이 설치돼 있어야 한다(backend 의 npm install).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const { captureDevServerScreenshot, runCommand } = require('../src/lib/screenshot');

const posixOnly = { skip: process.platform === 'win32' };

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

function listenerCounts() {
  return ['exit', 'SIGINT', 'SIGTERM', 'SIGHUP'].map((s) => process.listenerCount(s));
}

// "npm run dev" 로 뜨는 작은 HTTP 서버 프로젝트. 서버는 자기 pid 를 server.pid 에 남긴다.
// 시험이 끝나면 남은 서버를 끄고(pid 파일로 이 시험이 띄운 것만) 폴더를 지운다.
async function makeDevProject(t) {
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
  const serverPid = () => (fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf-8')) : 0);
  t.after(() => {
    const pid = serverPid();
    if (pid && alive(pid)) process.kill(pid, 'SIGKILL');
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return { dir, port, serverPid };
}

test('촬영이 끝나면 개발 서버 프로세스와 포트가 정리된다', { timeout: 120000 }, async (t) => {
  const before = listenerCounts();
  const { dir, port, serverPid } = await makeDevProject(t);

  const shots = await captureDevServerScreenshot(dir);
  assert.equal(shots.length, 1);
  assert.ok(shots[0].buffer && shots[0].buffer.length > 0, shots[0].error);

  assert.equal(alive(serverPid()), false, `server pid ${serverPid()} still alive`);
  assert.equal(await portOpen(port), false, `port ${port} still open`);
  assert.deepEqual(listenerCounts(), before, '종료 처리기가 남았다');
});

test('npm 을 띄우지 못하면 종료 처리기를 되돌린다', posixOnly, async (t) => {
  const before = listenerCounts();
  const { dir } = await makeDevProject(t);
  const savedPath = process.env.PATH;
  process.env.PATH = path.join(dir, 'no-such-bin');
  try {
    await assert.rejects(captureDevServerScreenshot(dir), /ENOENT/);
  } finally {
    process.env.PATH = savedPath;
  }
  assert.deepEqual(listenerCounts(), before);
});

test('시간 초과는 정해진 시간에 바로 알리고, 정리는 cleanups 로 이어서 끝낸다', posixOnly, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mirea-timeout-'));
  const pidFile = path.join(dir, 'child.pid');
  t.after(() => {
    const pid = fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf-8')) : 0;
    if (pid && alive(pid)) process.kill(pid, 'SIGKILL');
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const script = `require('fs').writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setInterval(() => {}, 1000);`;
  const cleanups = [];
  const started = Date.now();
  await assert.rejects(runCommand(process.execPath, ['-e', script], dir, 500, cleanups), /초 안에 끝나지 않았습니다/);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 1500, `rejected after ${elapsed}ms`);
  assert.equal(cleanups.length, 1);
  await Promise.all(cleanups);
  const pid = Number(fs.readFileSync(pidFile, 'utf-8'));
  assert.equal(alive(pid), false, `child pid ${pid} still alive`);
});

test('백엔드에 다른 SIGINT 리스너가 있으면 자식만 끄고 신호를 다시 보내지 않는다', { ...posixOnly, timeout: 60000 }, async (t) => {
  const { dir, port, serverPid } = await makeDevProject(t);
  const outFile = path.join(dir, 'out.json');
  const code = await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [path.join(__dirname, 'fixtures', 'signalDuringCapture.js'), dir, outFile], { stdio: 'ignore' });
    p.on('error', reject);
    p.on('exit', (c, sig) => resolve(sig || c));
  });
  assert.equal(code, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(outFile, 'utf-8')), { sigintCount: 1 });
  assert.equal(alive(serverPid()), false, `server pid ${serverPid()} still alive`);
  assert.equal(await portOpen(port), false, `port ${port} still open`);
});
