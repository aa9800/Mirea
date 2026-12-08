// 실행: cd backend && npm test  (= node --test "tests/**/*.test.js")
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildChildEnv } = require('../src/lib/childEnv');

const parent = {
  PATH: '/usr/bin',
  HOME: '/home/u',
  LANG: 'ko_KR.UTF-8',
  LC_ALL: 'C.UTF-8',
  TMPDIR: '/tmp',
  HTTPS_PROXY: 'http://proxy:8080',
  npm_config_cache: '/home/u/.npm',
  GEMINI_API_KEY: 'g-secret',
  ANTHROPIC_API_KEY: 'a-secret',
  ANTHROPIC_AUTH_TOKEN: 't-secret',
  ANTHROPIC_CONFIG_DIR: '/home/u/.anthropic',
  GITHUB_TOKEN: 'gh-secret',
  AWS_SECRET_ACCESS_KEY: 'aws-secret',
  DATABASE_URL: 'postgres://x',
  PORT: '4000',
};

test('AI 키·토큰·기타 백엔드 변수는 넘기지 않는다', () => {
  const env = buildChildEnv(parent);
  for (const k of ['GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_CONFIG_DIR', 'GITHUB_TOKEN', 'AWS_SECRET_ACCESS_KEY', 'DATABASE_URL', 'PORT']) {
    assert.equal(env[k], undefined, k);
  }
});

test('npm과 dev 서버 실행에 필요한 변수는 넘긴다', () => {
  const env = buildChildEnv(parent);
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.HOME, '/home/u');
  assert.equal(env.LANG, 'ko_KR.UTF-8');
  assert.equal(env.LC_ALL, 'C.UTF-8');
  assert.equal(env.TMPDIR, '/tmp');
  assert.equal(env.HTTPS_PROXY, 'http://proxy:8080');
  assert.equal(env.npm_config_cache, '/home/u/.npm');
});

test('Windows 변수는 대소문자와 관계없이 원래 이름 그대로 넘긴다', () => {
  const env = buildChildEnv(
    { Path: 'C:\\Windows', SystemRoot: 'C:\\Windows', ComSpec: 'cmd.exe', APPDATA: 'C:\\a', USERPROFILE: 'C:\\u', 'ProgramFiles(x86)': 'C:\\p', gemini_api_key: 'x' },
  );
  assert.equal(env.Path, 'C:\\Windows');
  assert.equal(env.SystemRoot, 'C:\\Windows');
  assert.equal(env.ComSpec, 'cmd.exe');
  assert.equal(env.APPDATA, 'C:\\a');
  assert.equal(env.USERPROFILE, 'C:\\u');
  assert.equal(env['ProgramFiles(x86)'], 'C:\\p');
  assert.equal(env.gemini_api_key, undefined);
});

test('npm_config 중 인증 값은 넘기지 않는다', () => {
  const env = buildChildEnv({ npm_config__authToken: 'x', 'npm_config_//registry.npmjs.org/:_authToken': 'y', NPM_TOKEN: 'z', npm_config_registry: 'r' });
  assert.deepEqual(Object.keys(env), ['npm_config_registry']);
});

test('npm_config 는 명시한 비인증 설정만 넘긴다', () => {
  const env = buildChildEnv({
    npm_config_key: 'tls-private-key',
    npm_config_cert: 'tls-cert',
    npm_config_otp: '123456',
    npm_config_api_key: 'k',
    npm_config_cache: '/c',
    npm_config_registry: 'r',
    npm_config_cafile: '/ca.pem',
  });
  assert.equal(env.npm_config_key, undefined);
  assert.equal(env.npm_config_cert, undefined);
  assert.equal(env.npm_config_otp, undefined);
  assert.equal(env.npm_config_api_key, undefined);
  assert.equal(env.npm_config_cache, '/c');
  assert.equal(env.npm_config_registry, 'r');
  assert.equal(env.npm_config_cafile, '/ca.pem');
});

test('설치·빌드·버전 관리자에 필요한 변수와 npm 동작 설정은 넘긴다', () => {
  const names = ['NODE_OPTIONS', 'SSL_CERT_FILE', 'SSL_CERT_DIR', 'NODE_USE_SYSTEM_CA', 'NODE_GYP_FORCE_PYTHON',
    'PROCESSOR_ARCHITEW6432', 'ALLUSERSPROFILE', 'PUBLIC', 'COMPUTERNAME', 'INCLUDE', 'LIB', 'LD_LIBRARY_PATH',
    'VOLTA_HOME', 'NVM_DIR', 'NVM_HOME', 'NVM_SYMLINK', 'FNM_DIR', 'ASDF_DIR', 'ASDF_DATA_DIR', 'MISE_DATA_DIR',
    'LC_ADDRESS', 'LC_PAPER', 'LC_TELEPHONE', 'LC_MEASUREMENT', 'LC_NAME', 'LC_IDENTIFICATION',
    'PUPPETEER_SKIP_DOWNLOAD', 'PUPPETEER_CACHE_DIR', 'BROWSER',
    'npm_config_ignore_scripts', 'npm_config_legacy_peer_deps', 'npm_config_offline', 'npm_config_prefer_offline',
    'npm_config_package_lock', 'npm_config_script_shell'];
  const env = buildChildEnv(Object.fromEntries(names.map((n) => [n, 'v'])));
  for (const n of names) assert.equal(env[n], 'v', n);
});

test('LC_ 는 로캘 변수 이름만 허용한다', () => {
  const env = buildChildEnv({ LC_CTYPE: 'C', LC_SECRET_THING: 'x' });
  assert.equal(env.LC_CTYPE, 'C');
  assert.equal(env.LC_SECRET_THING, undefined);
});

test('추가 변수는 부모 값을 덮어쓴다', () => {
  const env = buildChildEnv({ NO_COLOR: '0', FORCE_COLOR: '1', PATH: '/p' }, { NO_COLOR: '1', FORCE_COLOR: '0' });
  assert.equal(env.NO_COLOR, '1');
  assert.equal(env.FORCE_COLOR, '0');
  assert.equal(env.PATH, '/p');
});

test('프런트엔드 접두사 변수는 비밀일 수 있으므로 넘기지 않는다', () => {
  const env = buildChildEnv({ VITE_GEMINI_API_KEY: 'x', NEXT_PUBLIC_SECRET: 'y', REACT_APP_AUTH_TOKEN: 'z' });
  assert.deepEqual(env, {});
});

test('자격 증명이 들어 있는 레지스트리 주소는 넘기지 않는다', () => {
  assert.equal(buildChildEnv({ npm_config_registry: 'https://user:pass@npm.example.com/' }).npm_config_registry, undefined);
  assert.equal(buildChildEnv({ npm_config_registry: 'https://npm.example.com/' }).npm_config_registry, 'https://npm.example.com/');
});
