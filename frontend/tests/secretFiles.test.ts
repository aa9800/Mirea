// 실행: cd frontend && npm test  (= node --test --experimental-strip-types tests/secretFiles.test.ts)
import test from 'node:test';
import assert from 'node:assert/strict';
import { isSecretFile, splitSecretFiles } from '../src/lib/secretFiles.ts';

test('비밀값이 들어 있을 수 있는 파일은 제외한다', () => {
  for (const p of [
    '.env',
    'backend/.env',
    '.env.local',
    'app/.env.production',
    'prod.env',
    'config/local.env',
    '.envrc',
    'keys/server.pem',
    'certs/private.key',
    'AuthKey_ABC123.p8',
    'putty.ppk',
    'vault.kdbx',
    'office.ovpn',
    'id_rsa',
    'id_rsa_github',
    '.ssh/id_ed25519',
    '.ssh/config',
    'home/.aws/credentials',
    '.kube/config',
    '.docker/config.json',
    '.gnupg/pubring.kbx',
    'cert.p12',
    'store.pfx',
    'credentials.json',
    'config/service-account.json',
    'serviceAccountKey.json',
    'client_secret_123.apps.googleusercontent.com.json',
    'myapp-firebase-adminsdk-abc12.json',
    'application_default_credentials.json',
    '.npmrc',
    '.netrc',
    '.pgpass',
    '.htpasswd',
    'secrets.yaml',
    'secret.json',
    '.streamlit/secrets.toml',
    'prod.tfvars',
    'terraform.tfstate',
    'terraform.tfstate.backup',
    'C:\\proj\\.env',
    'id_rsa-work',
    'id_ed25519-sk',
    'prod.env.local',
    'app.env.production',
    '.dev.vars',
    'token.json',
    'token.pickle',
    '.yarnrc.yml',
    'auth.json',
    'kubeconfig',
    'kubeconfig.yaml',
    'secrets.ini',
    'secrets.properties',
    '.ssh/id_rsa.dist',
    '.aws/credentials.example',
    ' .npmrc',
    'proj/ .aws /config',
    '.env ',
    '.config/gh/hosts.yml',
    '.dev.vars.production',
    'prod.tfvars.json',
    'prod.tfstate',
    'prod.env.backup',
    'credentials',
    '.env.production.d.ts',
    '.env.local.pub',
  ]) {
    assert.equal(isSecretFile(p), true, p);
  }
});

test('예시 설정 파일과 일반 파일은 그대로 둔다', () => {
  for (const p of [
    '.env.example',
    'backend/.env.sample',
    '.env.template',
    '.env.dist',
    '.env.local.example',
    'web/.env.development.sample',
    'prod.env.example',
    'README.md',
    'src/env.ts',
    'environment.yml',
    'keyboard.py',
    'id_rsa.pub',
    '.ssh/id_ed25519.pub',
    'package.json',
    'notes/credentials-howto.md',
    'docker/config.json',
    'id_rsa_github.pub',
    'id_ed25519-work.pub',
    'src/.env.d.ts',
    'env.d.ts',
    'src/config.env.js',
    'app.env.ts',
    'vite.config.d.ts',
    '.env.d.ts',
    'gh/hosts.yml',
  ]) {
    assert.equal(isSecretFile(p), false, p);
  }
});

test('splitSecretFiles는 남길 파일과 제외한 이름을 나눈다', () => {
  const files = [{ n: 'a.py' }, { n: '.env' }, { n: 'b/.env.example' }, { n: 'k.pem' }];
  const { kept, skipped } = splitSecretFiles(files, (f) => f.n);
  assert.deepEqual(kept.map((f) => f.n), ['a.py', 'b/.env.example']);
  assert.deepEqual(skipped, ['.env', 'k.pem']);
});
