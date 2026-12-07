// 실행: cd frontend && node --test --experimental-strip-types tests/secretFiles.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { isSecretFile } from '../src/lib/secretFiles.ts';

test('비밀값이 들어 있을 수 있는 파일은 제외한다', () => {
  for (const p of [
    '.env',
    'backend/.env',
    '.env.local',
    'app/.env.production',
    'keys/server.pem',
    'certs/private.key',
    'id_rsa',
    '.ssh/id_ed25519',
    'cert.p12',
    'store.pfx',
    'credentials.json',
    'config/service-account.json',
    '.npmrc',
    '.netrc',
    'secrets.yaml',
    'C:\\proj\\.env',
  ]) {
    assert.equal(isSecretFile(p), true, p);
  }
});

test('예시 설정 파일과 일반 파일은 그대로 둔다', () => {
  for (const p of [
    '.env.example',
    'backend/.env.sample',
    '.env.template',
    'README.md',
    'src/env.ts',
    'environment.yml',
    'keyboard.py',
    'id_rsa.pub',
    'package.json',
    'notes/credentials-howto.md',
  ]) {
    assert.equal(isSecretFile(p), false, p);
  }
});
