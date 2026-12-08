// 과제 폼에 들어오는 파일 중 "비밀값이 들어 있을 수 있는 파일"을 가려내는 단일 규칙.
// 폼에 들어온 파일은 AI 참고 텍스트로 외부 AI에 전송되고, 첨부·원본으로 저장된 뒤
// 저장 시 git add -A + push로 GitHub에도 올라간다. 그래서 .env·키·인증서·클라우드 자격 증명
// 같은 파일은 폴더 분석과 수동 첨부 모두에서 입구에서 걸러낸다.
// (.env.example처럼 예시임이 이름에 드러난 파일은 공유용이므로 그대로 둔다.)

const EXAMPLE_SUFFIX = /\.(example|sample|template|dist)$/i;
const ENV_FILE = /(^\.env(\..+)?$)|(\.env(\.(local|dev|development|prod|production|stage|staging|test|bak|backup))?$)|(^\.envrc$)/i;
const SECRET_EXT = /\.(pem|key|p8|p12|pfx|ppk|jks|keystore|kdbx|ovpn|tfvars)$/i;
const SECRET_NAME_PATTERNS = [
  /^id_(rsa|dsa|ecdsa|ed25519)([_-].+)?$/i, // SSH 개인 키(.pub 공개 키는 isSecretFile 에서 먼저 제외)
  /^secrets?\.(json|ya?ml|toml|ini|properties)$/i,
  /^kubeconfig(\.ya?ml)?$/i,
  /^token\.(json|pickle)$/i,
  /\.tfstate(\..+)?$/i,
  /\.tfvars\.json$/i,
  /^\.dev\.vars(\..+)?$/i,
  /^client_secret.*\.json$/i,
  /firebase-adminsdk.*\.json$/i,
];
const SECRET_NAMES = new Set([
  'credentials', // ~/.aws/credentials 를 폴더 없이 고른 경우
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
  '.yarnrc',
  '.yarnrc.yml',
  'auth.json',
]);
// 이 폴더 아래 파일은 이름과 관계없이 자격 증명으로 본다(SSH 공개 키 제외).
const SECRET_DIRS = new Set(['.ssh', '.aws', '.kube', '.gnupg', '.docker']);

const SSH_PUBLIC_KEY = /^id_(rsa|dsa|ecdsa|ed25519)([_-].+)?\.pub$/i;

function isSecretName(name: string): boolean {
  if (EXAMPLE_SUFFIX.test(name)) return false;
  if (ENV_FILE.test(name)) return true;
  if (SECRET_EXT.test(name)) return true;
  if (SECRET_NAMES.has(name)) return true;
  return SECRET_NAME_PATTERNS.some((re) => re.test(name));
}

export function isSecretFile(path: string): boolean {
  // 백엔드(sanitizeRelPath)와 같게 경로 구간의 앞뒤 공백을 지우고 판정한다.
  // (그러지 않으면 " .npmrc" 가 여기를 통과한 뒤 저장 시 ".npmrc" 가 된다.)
  const parts = path
    .split(/[/\\]+/)
    .map((seg) => seg.trim().toLowerCase())
    .filter((seg) => seg && seg !== '.' && seg !== '..');
  const name = parts[parts.length - 1] ?? '';
  const dirs = parts.slice(0, -1);
  if (SSH_PUBLIC_KEY.test(name)) return false; // SSH 공개 키
  // 자격 증명 폴더 안은 예시처럼 보이는 이름이라도 막는다.
  if (dirs.some((d) => SECRET_DIRS.has(d))) return true;
  if (name === 'hosts.yml' && dirs.slice(-2).join('/') === '.config/gh') return true; // GitHub CLI 토큰
  if (name.endsWith('.d.ts')) {
    // 타입 선언은 코드 파일이다. 다만 .env.production.d.ts 처럼 비밀 이름에 붙인 경우는 막는다.
    const stem = name.slice(0, -'.d.ts'.length);
    return stem !== '.env' && stem !== 'env' && isSecretName(stem);
  }
  return isSecretName(name);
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
