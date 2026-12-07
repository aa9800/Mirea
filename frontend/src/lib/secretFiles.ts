// 과제 폼에 들어오는 파일 중 "비밀값이 들어 있을 수 있는 파일"을 가려내는 단일 규칙.
// 폼에 들어온 파일은 AI 참고 텍스트로 외부 AI에 전송되고, 첨부·원본으로 저장된 뒤
// 저장 시 git add -A + push로 GitHub에도 올라간다. 그래서 .env·키·인증서·클라우드 자격 증명
// 같은 파일은 폴더 분석과 수동 첨부 모두에서 입구에서 걸러낸다.
// (.env.example처럼 예시임이 이름에 드러난 파일은 공유용이므로 그대로 둔다.)

const EXAMPLE_SUFFIX = /\.(example|sample|template|dist)$/i;
const ENV_FILE = /(^\.env(\..+)?$)|(\.env(\.(local|dev|development|prod|production|stage|staging|test|bak))?$)|(^\.envrc$)/i;
const TYPE_DECL = /\.d\.ts$/i; // .env.d.ts 같은 타입 선언은 코드 파일
const SECRET_EXT = /\.(pem|key|p8|p12|pfx|ppk|jks|keystore|kdbx|ovpn|tfvars)$/i;
const SECRET_NAME_PATTERNS = [
  /^id_(rsa|dsa|ecdsa|ed25519)([_-].+)?$/i, // SSH 개인 키(.pub 공개 키는 isSecretFile 에서 먼저 제외)
  /^secrets?\.(json|ya?ml|toml|ini|properties)$/i,
  /^kubeconfig(\.ya?ml)?$/i,
  /^token\.(json|pickle)$/i,
  /^terraform\.tfstate(\..+)?$/i,
  /^client_secret.*\.json$/i,
  /firebase-adminsdk.*\.json$/i,
];
const SECRET_NAMES = new Set([
  'credentials.json',
  'service-account.json',
  'serviceaccountkey.json',
  'application_default_credentials.json',
  '.npmrc',
  '.pypirc',
  '.netrc',
  '.pgpass',
  '.htpasswd',
  '.my.cnf',
  '.git-credentials',
  '.dev.vars',
  '.yarnrc',
  '.yarnrc.yml',
  'auth.json',
]);
// 이 폴더 아래 파일은 이름과 관계없이 자격 증명으로 본다(.pub 공개 키 제외).
const SECRET_DIRS = new Set(['.ssh', '.aws', '.kube', '.gnupg', '.docker']);

export function isSecretFile(path: string): boolean {
  const parts = path.split(/[/\\]/).filter(Boolean);
  const name = (parts[parts.length - 1] ?? '').toLowerCase();
  if (name.endsWith('.pub')) return false; // 공개 키
  // 자격 증명 폴더 안은 예시처럼 보이는 이름이라도 막는다.
  if (parts.slice(0, -1).some((d) => SECRET_DIRS.has(d.toLowerCase()))) return true;
  if (EXAMPLE_SUFFIX.test(name) || TYPE_DECL.test(name)) return false;
  if (ENV_FILE.test(name)) return true;
  if (SECRET_EXT.test(name)) return true;
  if (SECRET_NAMES.has(name)) return true;
  return SECRET_NAME_PATTERNS.some((re) => re.test(name));
}

// 파일 목록을 남길 것과 제외할 것으로 나눈다. skipped에는 화면 안내용 경로(이름)를 담는다.
export function splitSecretFiles<T>(files: T[], pathOf: (f: T) => string): { kept: T[]; skipped: string[] } {
  const kept: T[] = [];
  const skipped: string[] = [];
  for (const f of files) {
    if (isSecretFile(pathOf(f))) skipped.push(pathOf(f));
    else kept.push(f);
  }
  return { kept, skipped };
}
