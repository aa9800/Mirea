// 스크린샷 기능이 띄우는 자식 프로세스(npm install, npm run dev/start, Chromium,
// Windows taskkill)에 넘길 환경 변수. 백엔드의 process.env를 통째로 넘기면 촬영 대상
// 프로젝트나 그 설치 스크립트가 GEMINI_API_KEY·ANTHROPIC_API_KEY 같은 백엔드 비밀값을
// 읽을 수 있다. 그래서 실행에 필요한 변수만 이름으로 골라 넘긴다(허용 목록).
// 프로젝트가 자기 파일(.env, .npmrc)에서 읽는 값은 이 목록과 관계없이 그대로 쓰인다.

// 이름을 대문자로 비교한다(Windows 환경 변수는 대소문자를 구분하지 않는다).
const ALLOWED = new Set([
  // 공통 실행 환경
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TERM', 'LANG', 'TZ',
  'LC_ALL', 'LC_CTYPE', 'LC_MESSAGES', 'LC_COLLATE', 'LC_NUMERIC', 'LC_TIME', 'LC_MONETARY',
  'LC_ADDRESS', 'LC_IDENTIFICATION', 'LC_MEASUREMENT', 'LC_NAME', 'LC_PAPER', 'LC_TELEPHONE',
  'TMPDIR', 'TMP', 'TEMP', 'DISPLAY', 'WAYLAND_DISPLAY', 'XDG_RUNTIME_DIR',
  'XDG_CACHE_HOME', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'LD_LIBRARY_PATH',
  // 네트워크·인증서(사내망에서 npm install 이 되게)
  'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'ALL_PROXY',
  'NODE_EXTRA_CA_CERTS', 'NODE_USE_SYSTEM_CA', 'SSL_CERT_FILE', 'SSL_CERT_DIR',
  // Node·네이티브 모듈 빌드
  'NODE_OPTIONS', 'NODE_GYP_FORCE_PYTHON', 'INCLUDE', 'LIB',
  'PUPPETEER_SKIP_DOWNLOAD', 'PUPPETEER_CACHE_DIR', 'BROWSER',
  // Node 버전 관리자(shim 이 PATH 에 있을 때 필요)
  'VOLTA_HOME', 'NVM_DIR', 'NVM_HOME', 'NVM_SYMLINK', 'FNM_DIR', 'ASDF_DIR', 'ASDF_DATA_DIR', 'MISE_DATA_DIR',
  // Windows 에서 npm·node·cmd 실행에 필요한 것
  'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'SYSTEMDRIVE',
  'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'USERNAME', 'COMPUTERNAME',
  'PROGRAMDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'PROGRAMW6432', 'ALLUSERSPROFILE', 'PUBLIC',
  'COMMONPROGRAMFILES', 'COMMONPROGRAMFILES(X86)',
  'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'PROCESSOR_ARCHITEW6432', 'OS',
  // npm 설정 중 인증과 무관한 것만(npm_config_key·cert·otp·_authToken 등은 넘기지 않음)
  'NPM_CONFIG_CACHE', 'NPM_CONFIG_REGISTRY', 'NPM_CONFIG_PREFIX', 'NPM_CONFIG_CAFILE',
  'NPM_CONFIG_STRICT_SSL', 'NPM_CONFIG_LOGLEVEL', 'NPM_CONFIG_FUND', 'NPM_CONFIG_AUDIT',
  'NPM_CONFIG_UPDATE_NOTIFIER', 'NPM_CONFIG_PYTHON', 'NPM_CONFIG_MSVS_VERSION',
  // 사용자가 환경 변수로 정한 설치 동작(설치 스크립트 차단 등)은 유지한다.
  'NPM_CONFIG_IGNORE_SCRIPTS', 'NPM_CONFIG_LEGACY_PEER_DEPS', 'NPM_CONFIG_OFFLINE',
  'NPM_CONFIG_PREFER_OFFLINE', 'NPM_CONFIG_PACKAGE_LOCK', 'NPM_CONFIG_SCRIPT_SHELL',
]);
// 주소에 사용자 이름·암호가 들어 있으면 넘기지 않는다(https://user:pass@host/).
const URL_WITH_CREDENTIALS = /^[a-z][a-z0-9+.-]*:\/\/[^/@]+@/i;
const URL_VALUED = new Set(['NPM_CONFIG_REGISTRY']);

// extraEnv 는 호출부가 고정값(색 끄기 등)을 덧붙일 때만 쓴다. 비밀값을 넣지 말 것.
function buildChildEnv(parentEnv = process.env, extraEnv = {}) {
  const env = {};
  for (const [key, value] of Object.entries(parentEnv)) {
    if (value === undefined) continue;
    const upper = key.toUpperCase();
    if (!ALLOWED.has(upper)) continue;
    if (URL_VALUED.has(upper) && URL_WITH_CREDENTIALS.test(value)) continue;
    env[key] = value;
  }
  return { ...env, ...extraEnv };
}

module.exports = { buildChildEnv };
