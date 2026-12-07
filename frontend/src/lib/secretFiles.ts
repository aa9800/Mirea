// 폴더 분석에서 통째로 건너뛸 "비밀값이 들어 있을 수 있는 파일".
// 폴더에서 고른 파일은 AI 참고 텍스트로 외부 AI에 전송되고, 첨부·원본으로 저장된 뒤
// 저장 시 git add -A + push로 GitHub에도 올라간다. 그래서 .env·키·인증서 같은 파일은
// 읽지도, 첨부하지도, 스크린샷용으로 업로드하지도 않도록 입구에서 걸러낸다.
// (.env.example처럼 예시임이 이름에 드러난 파일은 공유용이므로 그대로 둔다.)

const EXAMPLE_ENV = /^\.env\.(example|sample|template|dist)$/i;
const ENV_FILE = /^\.env(\..+)?$/i;
const SECRET_EXT = /\.(pem|key|p12|pfx|jks|keystore)$/i;
const SECRET_NAMES = new Set([
  'id_rsa',
  'id_dsa',
  'id_ecdsa',
  'id_ed25519',
  'credentials.json',
  'service-account.json',
  '.npmrc',
  '.pypirc',
  '.netrc',
  '.git-credentials',
  'secrets.json',
  'secrets.yaml',
  'secrets.yml',
]);

export function isSecretFile(path: string): boolean {
  const name = (path.split(/[/\\]/).pop() ?? '').toLowerCase();
  if (EXAMPLE_ENV.test(name)) return false;
  if (ENV_FILE.test(name)) return true;
  if (SECRET_EXT.test(name)) return true;
  return SECRET_NAMES.has(name);
}
