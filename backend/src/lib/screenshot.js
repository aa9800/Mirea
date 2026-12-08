const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execFile } = require('child_process');
const { buildChildEnv } = require('./childEnv');

// 로컬 프로젝트 폴더를 실제로 실행해서(npm install → npm run dev/start) 화면을
// 헤드리스 브라우저로 스크린샷 찍는다. 브라우저의 폴더 선택(webkitdirectory)은
// 절대 경로를 안 주기 때문에, 이 기능만은 사용자가 직접 폴더 경로 문자열을
// 입력해야 한다 — 이 백엔드가 같은 컴퓨터에서 돌기 때문에 가능한 예외다.
//
// 이건 임의의 코드를 실제로 실행하는 기능이다. 사용자가 직접 지정한 자기 프로젝트
// 폴더에서만 동작하고(터미널에서 npm run dev 치는 것과 동일한 신뢰 수준), 자동으로
// 아무 폴더나 대상으로 삼지 않는다 — 반드시 이 경로 입력 + 버튼 클릭이 있어야 실행된다.

const NPM_CMD = 'npm';
// Windows에서는 .cmd 스크립트(npm.cmd)를 shell:true 없이 직접 spawn하면 Node 보안
// 정책상 EINVAL로 막힌다 (ant CLI 때 같은 문제를 겪었다). 여기서 shell을 타는 인자는
// 'install'/'run'/'dev'/'start' 같은 고정 문자열뿐이라(사용자 입력이 안 섞임) 안전하다.
// 환경 변수는 호출할 때마다 만든다(모듈을 먼저 불러온 뒤 dotenv 가 읽혀도 맞게).
// 백엔드 비밀값(AI 키 등)은 넘기지 않고 실행에 필요한 변수만 넘긴다(childEnv.js).
const NO_COLOR_ENV = { NO_COLOR: '1', FORCE_COLOR: '0' };
const IS_WIN = process.platform === 'win32';
function spawnOpts() {
  return {
    windowsHide: true,
    shell: IS_WIN,
    // POSIX에서는 npm을 새 프로세스 그룹의 리더로 띄워야 killTree가 npm 아래의
    // sh·node(실제 서버)까지 그룹째 끌 수 있다. 그룹 없이 띄우면 npm만 죽고 서버가 남는다.
    detached: !IS_WIN,
    // Vite 등 대부분의 dev 서버는 색깔 출력을 켜두면 "http://localhost:5174/"의 포트
    // 숫자 앞뒤로 ANSI 이스케이프 코드를 끼워넣는다 — URL 정규식이 못 읽는 원인이 됐다.
    // NO_COLOR/FORCE_COLOR로 최대한 색을 끄고, 그래도 남는 코드는 아래 stripAnsi로 제거한다.
    env: buildChildEnv(process.env, NO_COLOR_ENV),
  };
}

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*[a-zA-Z]/g;
function stripAnsi(str) {
  return str.replace(ANSI_RE, '');
}

const WALK_IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', '.claude', '.vscode', '.idea',
]);
const SOURCE_EXTS = ['.tsx', '.jsx', '.ts', '.js'];
const MAX_ROUTES = 10;

function walkFiles(dir, exts, results = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (WALK_IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, results);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// React Router 스타일: <Route path="/about" ...> JSX 패턴을 소스 코드에서 정규식으로 찾는다.
// (react-router-dom의 createBrowserRouter({path: ...}) 객체 설정 방식은 일반 객체와
// 구분이 안 돼서 오탐이 많아 이 버전에서는 다루지 않는다 — JSX <Route>만 인식한다.)
function detectReactRouterPaths(projectPath) {
  const srcDir = fs.existsSync(path.join(projectPath, 'src')) ? path.join(projectPath, 'src') : projectPath;
  const files = walkFiles(srcDir, SOURCE_EXTS);
  const routeRe = /<Route\b[^>]*\bpath\s*=\s*["']([^"']+)["']/g;
  const found = new Set();
  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf-8');
    } catch {
      continue;
    }
    let m;
    while ((m = routeRe.exec(text))) {
      found.add(m[1]);
    }
  }
  return found;
}

// Next.js 파일 기반 라우팅: app/**/page.tsx 또는 pages/**/*.tsx 파일 위치로 경로를 유추한다.
function detectNextFileRoutes(projectPath) {
  const found = new Set();
  const candidates = [
    { dir: path.join(projectPath, 'app'), appRouter: true },
    { dir: path.join(projectPath, 'src', 'app'), appRouter: true },
    { dir: path.join(projectPath, 'pages'), appRouter: false },
    { dir: path.join(projectPath, 'src', 'pages'), appRouter: false },
  ];
  for (const { dir, appRouter } of candidates) {
    if (!fs.existsSync(dir)) continue;
    for (const file of walkFiles(dir, SOURCE_EXTS)) {
      const rel = path.relative(dir, file).replace(/\\/g, '/');
      const base = path.basename(rel).replace(/\.(tsx|jsx|ts|js)$/, '');
      const dirPart = path.dirname(rel);

      if (appRouter && base !== 'page') continue;
      if (!appRouter && (/^_/.test(path.basename(rel)) || /^api(\/|$)/.test(rel))) continue;

      let routePath = appRouter ? (dirPart === '.' ? '' : `/${dirPart}`) : `/${dirPart === '.' ? '' : dirPart}/${base}`;
      routePath = routePath
        .replace(/\/index$/, '')
        .replace(/\/\([^/]+\)/g, '') // Next.js 라우트 그룹 (group) 은 URL에 안 나타남
        .replace(/\/+/g, '/');
      if (routePath === '') routePath = '/';
      if (/[[\]:]/.test(routePath)) continue; // 동적 세그먼트([id] 등)는 실제 데이터가 없어 건너뜀
      found.add(routePath);
    }
  }
  return found;
}

// 프로젝트에서 자동으로 찾을 수 있는 페이지 경로 목록을 만든다. 완벽한 라우터 파서가
// 아니라 휴리스틱이라 다 못 찾을 수 있고, 동적 경로(:id, [id])는 실제 데이터 없이는
// 의미 있게 못 찍으니 건너뛴다 — 그래도 루트("/")는 항상 포함해서 최소 한 장은 보장한다.
function detectRoutes(projectPath) {
  const found = new Set(['/']);
  for (const p of detectReactRouterPaths(projectPath)) {
    if (!/[:*]|\$\{/.test(p)) found.add(p.startsWith('/') ? p : `/${p}`);
  }
  for (const p of detectNextFileRoutes(projectPath)) found.add(p);
  return Array.from(found).slice(0, MAX_ROUTES);
}

// package.json이 없는(빌드 도구 없는 순수 HTML/CSS/JS) 프로젝트용 — 재귀적으로
// .html 파일을 찾는다. index.html이 있으면 항상 맨 앞으로 와서 첫 스크린샷이 된다.
function findHtmlFiles(projectPath) {
  const results = walkFiles(projectPath, ['.html', '.htm']);
  results.sort((a, b) => {
    const aIsIndex = path.basename(a).toLowerCase() === 'index.html';
    const bIsIndex = path.basename(b).toLowerCase() === 'index.html';
    if (aIsIndex === bIsIndex) return 0;
    return aIsIndex ? -1 : 1;
  });
  return results.slice(0, MAX_ROUTES);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

// 빌드 도구/서버가 아예 없는 프로젝트를 위한 최소 정적 파일 서버. file://로 직접
// 열면 최신 브라우저가 ES 모듈 스크립트(<script type="module">)를 CORS로 막아버려서
// 화면이 반쯤 깨져 보일 수 있어, 진짜 http:// 로 서빙한다. 폴더 밖으로는 못 나가게 막는다.

// 두 인자 모두 realpath 로 구한 실제 경로여야 한다. 문자열 접두사 비교는 /tmp/proj 와
// /tmp/proj-secret 를 구분하지 못해서 path.relative 로 판정한다.
function isInsideRoot(rootReal, targetReal) {
  const rel = path.relative(rootReal, targetReal);
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

// 요청 경로를 실제 파일 경로로 바꾼다. 심볼릭 링크를 따라간 실제 위치가 루트 밖이면
// FORBIDDEN, 파일이 없으면 null. 그 밖의 오류(권한 거부 등)는 그대로 던진다.
// 응답은 검사를 통과한 실제 경로(real)를 읽고, Content-Type 은 요청 경로(typePath)의
// 확장자로 정한다.
const FORBIDDEN = Symbol('forbidden');
async function realOrNull(p) {
  try {
    return await fs.promises.realpath(p);
  } catch (err) {
    if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null;
    throw err;
  }
}

async function resolveStaticFile(rootReal, urlPath) {
  let typePath = path.join(rootReal, urlPath);
  let real = await realOrNull(typePath);
  if (!real) return null;
  if (!isInsideRoot(rootReal, real)) return FORBIDDEN;
  if ((await fs.promises.stat(real)).isDirectory()) {
    typePath = path.join(typePath, 'index.html');
    real = await realOrNull(path.join(real, 'index.html'));
    if (!real) return null;
    if (!isInsideRoot(rootReal, real)) return FORBIDDEN;
  }
  return { real, typePath };
}

function serveStaticDir(rootDir) {
  return new Promise((resolve, reject) => {
    let rootReal;
    try {
      rootReal = fs.realpathSync(rootDir);
    } catch (err) {
      reject(err);
      return;
    }
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const file = await resolveStaticFile(rootReal, urlPath);
        if (file === FORBIDDEN) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const data = file && (await fs.promises.readFile(file.real).catch(() => null));
        if (!data) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(file.typePath).toLowerCase()] || 'application/octet-stream' });
        res.end(data);
      } catch (err) {
        // 오류 내용(서버 파일 경로 포함)은 응답에 싣지 않고 로그에만 남긴다.
        console.warn('[screenshot] static server error:', err && err.code ? err.code : err);
        res.writeHead(500);
        res.end('Internal error');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

// 여러 페이지를 순서대로 접속해 스크린샷을 찍는다 (npm dev 서버든 정적 서버든 공용).
async function shootPages(page, baseUrl, pagePaths) {
  const shots = [];
  for (const pagePath of pagePaths) {
    try {
      await page.goto(new URL(pagePath, baseUrl).href, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise((r) => setTimeout(r, 500));
      const buffer = await page.screenshot({ type: 'png' });
      shots.push({ path: pagePath, buffer });
    } catch (err) {
      // 페이지 하나가 실패해도(예: 그 경로에서만 에러) 나머지는 계속 진행한다.
      shots.push({ path: pagePath, error: err.message });
    }
  }
  return shots;
}

// POSIX에서 자식은 별도 프로세스 그룹이라 터미널의 Ctrl+C(SIGINT)가 닿지 않는다.
// 그래서 살아 있는 그룹을 기억해 두었다가 백엔드가 꺼질 때 같이 끈다.
const liveGroups = new Set();
const EXIT_SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
let exitHandlersOn = false;

// 그룹에 신호를 보낸다. 그룹이 이미 없으면(ESRCH) 조용히 넘어가고, 다른 실패는 남긴다.
function signalGroup(pgid, signal) {
  try {
    process.kill(-pgid, signal);
  } catch (err) {
    if (err.code !== 'ESRCH') console.warn(`[screenshot] 프로세스 그룹 ${pgid} 종료 실패: ${err.message}`);
  }
}

function killLiveGroupsNow() {
  for (const pgid of liveGroups) signalGroup(pgid, 'SIGKILL');
}

function onExitSignal(signal) {
  killLiveGroupsNow();
  liveGroups.clear();
  setExitHandlers(false);
  // 이 신호를 받는 다른 리스너가 없을 때만 같은 신호를 다시 보내 기본 동작(종료)을 따른다.
  // 다른 리스너가 있으면 종료 여부는 그 리스너에 맡긴다.
  if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
}

function setExitHandlers(on) {
  if (exitHandlersOn === on) return;
  exitHandlersOn = on;
  const method = on ? 'on' : 'removeListener';
  process[method]('exit', killLiveGroupsNow);
  for (const s of EXIT_SIGNALS) process[method](s, onExitSignal);
}

function releaseGroup(pgid) {
  liveGroups.delete(pgid);
  if (liveGroups.size === 0) setExitHandlers(false);
}

// 그룹이 사라진 것은 ESRCH 로만 판단한다(EPERM 등은 아직 있는 것으로 본다).
function groupAlive(pgid) {
  try {
    process.kill(-pgid, 0);
    return true;
  } catch (err) {
    return err.code !== 'ESRCH';
  }
}

const KILL_WAIT_MS = 5000;

// 자식 프로세스 트리를 끈다. POSIX에서는 그룹 전체에 SIGKILL을 보내고 그룹이 사라질
// 때까지(최대 KILL_WAIT_MS) 기다린다. Windows는 taskkill /T /F로 끄고 기다리지 않는다.
async function killTree(pid) {
  if (!pid) return;
  if (IS_WIN) {
    execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, env: buildChildEnv() }, () => {});
    return;
  }
  const deadline = Date.now() + KILL_WAIT_MS;
  while (groupAlive(pid) && Date.now() < deadline) {
    signalGroup(pid, 'SIGKILL');
    await new Promise((r) => setTimeout(r, 50));
  }
  if (groupAlive(pid)) {
    console.warn(`[screenshot] 프로세스 그룹 ${pid}이 ${KILL_WAIT_MS / 1000}초 안에 끝나지 않았습니다(백엔드 종료 때 다시 시도).`);
    return;
  }
  releaseGroup(pid);
}

// 자식이 스스로 끝났을 때의 정리. POSIX에서만 그룹에 남은 프로세스를 끄고,
// Windows는 원래처럼 아무것도 하지 않는다.
function cleanupAfterExit(pid) {
  return IS_WIN ? Promise.resolve() : killTree(pid);
}

// 종료 처리기는 spawn 전에 걸어 둔다(띄운 직후 신호가 와도 그룹을 끌 수 있게).
// spawn이 실패해 pid가 없으면 되돌린다.
function spawnChild(cmd, args, cwd) {
  if (IS_WIN) return spawn(cmd, args, { cwd, ...spawnOpts() });
  setExitHandlers(true);
  let child;
  try {
    child = spawn(cmd, args, { cwd, ...spawnOpts() });
  } catch (err) {
    if (liveGroups.size === 0) setExitHandlers(false);
    throw err;
  }
  if (child.pid) liveGroups.add(child.pid);
  else if (liveGroups.size === 0) setExitHandlers(false);
  return child;
}

// 결과(성공·실패·시간 초과)는 곧바로 알리고, 프로세스 정리는 이어서 진행한다.
// 정리 Promise는 cleanups에 넣으니 호출자가 끝나기 전에 기다린다.
function runCommand(cmd, args, cwd, timeoutMs, cleanups = []) {
  return new Promise((resolve, reject) => {
    const child = spawnChild(cmd, args, cwd);
    let stderr = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${cmd} ${args.join(' ')} 실행이 ${Math.round(timeoutMs / 1000)}초 안에 끝나지 않았습니다.`));
      cleanups.push(killTree(child.pid));
    }, timeoutMs);
    child.stderr?.on('data', (d) => {
      stderr += stripAnsi(d.toString());
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
      cleanups.push(cleanupAfterExit(child.pid));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} 실패 (exit ${code}): ${stderr.slice(-500)}`));
      // 정상 종료여도 그룹에 남은 프로세스가 있으면 같이 끈다(POSIX).
      cleanups.push(cleanupAfterExit(child.pid));
    });
  });
}

// 개발 서버 프로세스를 띄우고, stdout/stderr에서 "http://localhost:PORT" 같은
// URL이 찍히길 기다린다 (Vite/CRA/Next 등 대부분의 dev 서버가 이 형태로 출력한다).
// 포트를 미리 가정하지 않는 이유: 이 앱 자신도 5173을 쓰고 있어서 대상 프로젝트가
// 같은 기본 포트를 쓰면 실제로 뜬 포트가 다를 수 있다 — 출력에서 실제 URL을 읽는
// 쪽이 훨씬 안전하다.
// 실패·시간 초과도 runCommand처럼 먼저 알리고 정리는 cleanups에 넣는다.
function startDevServerAndWaitForUrl(projectPath, script, timeoutMs, cleanups = []) {
  return new Promise((resolve, reject) => {
    const child = spawnChild(NPM_CMD, ['run', script], projectPath);
    let buffer = '';
    let settled = false;
    let candidateUrl = null;
    let graceTimer = null;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      if (graceTimer) clearTimeout(graceTimer);
      reject(
        new Error(
          `개발 서버가 ${Math.round(timeoutMs / 1000)}초 안에 시작하지 않았습니다.\n---\n${buffer.slice(-1000)}`,
        ),
      );
      cleanups.push(killTree(child.pid));
    }, timeoutMs);

    function finalize(url) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      resolve({ child, url });
    }

    function checkForUrl(chunk) {
      buffer += stripAnsi(chunk);
      if (settled) return;

      // Next.js 등은 같은 프로젝트에 이미 떠있는 dev 서버가 있으면, 방금 새로 띄운
      // 인스턴스는 다른 포트로 잠깐 떴다가 스스로 종료하고 "기존 서버"의 주소를
      // 알려준다 — 그 경우 방금 뜬(곧 죽을) URL이 아니라 기존 서버 URL을 써야 한다.
      const existingMatch = buffer.match(
        /existing\s+(?:next\s+)?(?:dev(?:elopment)?\s+)?server.*?(https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d+\/?)/is,
      );
      if (existingMatch) {
        finalize(existingMatch[1]);
        return;
      }

      if (!candidateUrl) {
        const match = buffer.match(/https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):(\d+)\S*/);
        if (match) {
          candidateUrl = match[0];
          // 곧바로 확정하지 않고, 위의 "이미 실행 중" 안내가 뒤따라오는지 잠깐 더
          // 지켜본다 — 없으면 이 후보 URL을 그대로 쓴다.
          graceTimer = setTimeout(() => finalize(candidateUrl), 1500);
        }
      }
    }

    child.stdout?.on('data', (d) => checkForUrl(d.toString()));
    child.stderr?.on('data', (d) => checkForUrl(d.toString()));
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      reject(err);
      cleanups.push(cleanupAfterExit(child.pid));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (graceTimer) clearTimeout(graceTimer);
      reject(new Error(`개발 서버 프로세스가 예상보다 일찍 종료됐습니다 (exit ${code}).\n${buffer.slice(-1000)}`));
      cleanups.push(cleanupAfterExit(child.pid));
    });
  });
}

// backend/frontend처럼 나뉜 모노레포는 최상위에 package.json이 없을 수 있다(이
// Study Archive 프로젝트 자체가 그 구조다). 그런 경우 화면을 찍어야 하니 "프론트
// 엔드로 보이는" 하위 폴더를 찾는다. 백엔드도 흔히 "start" 스크립트가 있어서
// (API 서버 실행용) 아무 package.json이나 집으면 API 서버를 스크린샷 시도하는
// 실수를 하게 되니, index.html이 있거나 vite/react/next 같은 프레임워크 의존성이
// 있는 경우만 "프론트엔드"로 인정한다.
const FRONTEND_SUBDIR_NAMES = ['frontend', 'client', 'web', 'webapp', 'app', 'www', 'ui'];
const FRONTEND_INDICATOR_DEPS = [
  'vite', 'react', 'react-dom', 'next', 'vue', '@angular/core', 'svelte', 'react-scripts', 'parcel',
];

function readDevScript(dir) {
  const pkgPath = path.join(dir, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  } catch {
    return null;
  }
  const scripts = pkg.scripts || {};
  const devScript = scripts.dev ? 'dev' : scripts.start ? 'start' : null;
  return devScript ? { devScript, pkg } : null;
}

function looksLikeFrontend(dir, pkg) {
  if (fs.existsSync(path.join(dir, 'index.html'))) return true;
  const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  return FRONTEND_INDICATOR_DEPS.some((d) => d in deps);
}

// 실제로 npm run dev/start를 실행할 폴더를 정한다. 루트가 프론트엔드처럼 보이면
// 그대로 쓰고, 아니면 frontend/client/web 같은 흔한 하위 폴더 이름을 차례로
// 확인한다. 프론트엔드로 확신할 수 있는 폴더가 없으면 마지막 수단으로 루트에
// dev/start 스크립트만 있어도 시도는 해본다(프레임워크 감지가 안 되는 경우 대비).
function resolveWebProjectRoot(projectPath) {
  const rootScript = readDevScript(projectPath);
  if (rootScript && looksLikeFrontend(projectPath, rootScript.pkg)) {
    return { dir: projectPath, devScript: rootScript.devScript };
  }

  for (const name of FRONTEND_SUBDIR_NAMES) {
    const dir = path.join(projectPath, name);
    if (!fs.existsSync(dir)) continue;
    const found = readDevScript(dir);
    if (found && looksLikeFrontend(dir, found.pkg)) {
      return { dir, devScript: found.devScript };
    }
  }

  if (rootScript) return { dir: projectPath, devScript: rootScript.devScript };
  return null;
}

// 개발 서버·정적 파일 촬영이 같은 브라우저 시작 정책을 쓴다(백엔드 비밀값 미전달).
function launchBrowser(puppeteer) {
  return puppeteer.launch({ headless: true, env: buildChildEnv() });
}

function loadPuppeteer() {
  try {
    // eslint-disable-next-line global-require
    return require('puppeteer');
  } catch {
    const e = new Error('puppeteer 패키지가 설치되어 있지 않습니다. backend 폴더에서 npm install puppeteer를 실행해주세요.');
    e.code = 'NO_PUPPETEER';
    throw e;
  }
}

// package.json + dev/start 스크립트가 있는 프로젝트(Vite/CRA/Next 등) — 실제로
// npm install/run dev로 띄운 뒤 소스 코드에서 찾은 라우트들을 스크린샷 찍는다.
async function captureFromDevServer(projectPath, devScript, puppeteer) {
  // 설치·서버 시작이 실패하면 오류는 바로 오지만 프로세스 정리는 이어서 진행된다.
  // 이 함수가 끝나기 전에 그 정리까지 기다린다.
  const cleanups = [];
  try {
    const nodeModulesPath = path.join(projectPath, 'node_modules');
    if (!fs.existsSync(nodeModulesPath)) {
      await runCommand(NPM_CMD, ['install'], projectPath, 5 * 60 * 1000, cleanups);
      // 설치 그룹이 완전히 정리된 뒤에 개발 서버를 시작한다.
      await Promise.all(cleanups.splice(0));
    }

    const routes = detectRoutes(projectPath);
    const { child, url } = await startDevServerAndWaitForUrl(projectPath, devScript, 60 * 1000, cleanups);

    try {
      // SPA가 JS로 화면을 마저 그릴 시간을 조금 더 준다.
      await new Promise((r) => setTimeout(r, 2000));

      const browser = await launchBrowser(puppeteer);
      try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 800 });
        return await shootPages(page, url, routes);
      } finally {
        await browser.close();
      }
    } finally {
      await killTree(child.pid);
    }
  } finally {
    await Promise.all(cleanups);
  }
}

// 빌드 도구/서버가 없는 순수 HTML/CSS/JS 프로젝트 — npm install/run dev 없이,
// 폴더를 그대로 정적 파일 서버로 잠깐 띄워서 찾은 .html 파일들을 스크린샷 찍는다.
async function captureFromStaticFiles(projectPath, htmlFiles, puppeteer) {
  const server = await serveStaticDir(projectPath);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/`;
  const pagePaths = htmlFiles.map((f) => '/' + path.relative(projectPath, f).replace(/\\/g, '/'));

  try {
    const browser = await launchBrowser(puppeteer);
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      return await shootPages(page, baseUrl, pagePaths);
    } finally {
      await browser.close();
    }
  } finally {
    server.close();
  }
}

async function captureDevServerScreenshot(projectPath) {
  if (!fs.existsSync(projectPath) || !fs.statSync(projectPath).isDirectory()) {
    const e = new Error('해당 경로의 폴더를 찾을 수 없습니다. 정확한 절대 경로인지 확인해주세요.');
    e.code = 'NOT_FOUND';
    throw e;
  }

  const puppeteer = loadPuppeteer();

  const resolved = resolveWebProjectRoot(projectPath);
  if (resolved) {
    return captureFromDevServer(resolved.dir, resolved.devScript, puppeteer);
  }

  // package.json이 없거나 dev/start 스크립트가 없으면 — 빌드 도구 없는 순수
  // HTML/CSS/JS 프로젝트일 수 있으니 .html 파일을 찾아서 정적으로 서빙해본다.
  const htmlFiles = findHtmlFiles(projectPath);
  if (htmlFiles.length === 0) {
    // 흔한 오해: 주피터 노트북(.ipynb) 폴더를 여기 넣는 경우 — 노트북은 브라우저로
    // 띄우는 웹 페이지가 아니라서 이 기능 대상이 아니다. "폴더로 분석" 쪽으로 안내한다.
    const hasNotebook = walkFiles(projectPath, ['.ipynb']).length > 0;
    const e = new Error(
      hasNotebook
        ? '이 폴더는 주피터 노트북(.ipynb)인 것 같아요 — 노트북은 브라우저로 띄우는 웹 페이지가 아니라 이 기능(스크린샷) 대상이 아닙니다. 등록 폼의 "📁 폴더로 분석" 버튼을 대신 사용해주세요 (노트북 안의 코드·실행 결과·출력 이미지를 직접 읽어옵니다).'
        : 'package.json의 "dev"/"start" 스크립트도, .html 파일도 찾지 못했습니다 — 웹 프로젝트 폴더가 맞는지 확인해주세요.',
    );
    e.code = 'NOT_A_PROJECT';
    throw e;
  }
  return captureFromStaticFiles(projectPath, htmlFiles, puppeteer);
}

module.exports = { captureDevServerScreenshot, serveStaticDir, isInsideRoot, runCommand };
