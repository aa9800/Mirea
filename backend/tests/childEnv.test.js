// 실행: cd backend && npm test  (= node --test tests/childEnv.test.js)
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

test('npm과 dev 서버 실행에 필요한 변수는 넘기고 색 출력은 끈다', () => {
  const env = buildChildEnv(parent);
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.HOME, '/home/u');
  assert.equal(env.LANG, 'ko_KR.UTF-8');
  assert.equal(env.LC_ALL, 'C.UTF-8');
  assert.equal(env.TMPDIR, '/tmp');
  assert.equal(env.HTTPS_PROXY, 'http://proxy:8080');
  assert.equal(env.npm_config_cache, '/home/u/.npm');
  assert.equal(env.NO_COLOR, '1');
  assert.equal(env.FORCE_COLOR, '0');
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
  assert.deepEqual(Object.keys(env).filter((k) => !['NO_COLOR', 'FORCE_COLOR'].includes(k)), ['npm_config_registry']);
});
