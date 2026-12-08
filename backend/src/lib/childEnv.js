// 스크린샷을 찍으려고 실행하는 프로젝트(npm install, npm run dev/start)에 넘길 환경 변수.
// 백엔드의 process.env를 통째로 넘기면 촬영 대상 프로젝트나 그 설치 스크립트가
// GEMINI_API_KEY·ANTHROPIC_API_KEY 같은 백엔드 비밀값을 읽을 수 있다. 그래서 npm과
// 개발 서버 실행에 필요한 변수만 허용 목록으로 골라 넘긴다.

// 이름을 대문자로 비교한다(Windows 환경 변수는 대소문자를 구분하지 않는다).
const ALLOWED = new Set([
  // 공통
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'LANG', 'TZ',
  'TMPDIR', 'TMP', 'TEMP',
  'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'ALL_PROXY',
  'NODE_EXTRA_CA_CERTS', 'XDG_CACHE_HOME', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME',
  // Windows에서 npm·node·cmd 실행에 필요한 것
  'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'SYSTEMDRIVE',
  'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'USERNAME',
  'PROGRAMDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432',
  'COMMONPROGRAMFILES', 'COMMONPROGRAMFILES(X86)',
  'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'OS',
]);
const ALLOWED_PREFIX = ['LC_', 'NPM_CONFIG_'];
// npm_config_* 라도 인증 값은 넘기지 않는다.
const AUTH_LIKE = /(AUTH|TOKEN|PASSWORD|_PASS$|SECRET|CERTFILE|KEYFILE)/;

function buildChildEnv(parentEnv = process.env) {
  const env = {};
  for (const [key, value] of Object.entries(parentEnv)) {
    if (value === undefined) continue;
    const upper = key.toUpperCase();
    const allowed = ALLOWED.has(upper) || ALLOWED_PREFIX.some((p) => upper.startsWith(p));
    if (allowed && !AUTH_LIKE.test(upper)) env[key] = value;
  }
  // dev 서버가 URL 숫자 사이에 ANSI 색 코드를 끼워넣지 않게 색 출력을 끈다.
  env.NO_COLOR = '1';
  env.FORCE_COLOR = '0';
  return env;
}

module.exports = { buildChildEnv };
