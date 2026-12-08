# Study Archive

![Frontend: React + TypeScript](https://img.shields.io/badge/Frontend-React_%2B_TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)
![Backend: Node.js + Express](https://img.shields.io/badge/Backend-Node.js_%2B_Express-339933?style=flat-square&logo=node.js&logoColor=white)
![Role: Solo Project](https://img.shields.io/badge/Role-Solo_Project-4A5568?style=flat-square)

A personal web app for archiving coursework—problems, code, run results, images, attachments, and lessons learned—in one place, with optional automatic GitHub backup on save.

[Browse Archived Assignments (`assignments/`)](./assignments/) · [Project Plan (`PROJECT_PLAN.md`)](./PROJECT_PLAN.md) · [한국어 설명](#한국어-설명)

---

## Overview & Key Features

Study Archive stores personal study assignments on the local file system (`assignments/`) by default. Inside a detected Git repository, saving, editing, or deleting stages all changes at the repository root (`git add -A`), checks for staged changes, and—if any exist—attempts `git commit` and `git push` regardless of whether a remote is configured (if nothing changed, commit and push are skipped).

- **Assignment management**: Upload, edit, delete, and favorite entries with title, subject, date, description, multi-block code (syntax highlighted), run results (text + images), attachments, tags, lessons learned, and difficulties.
- **Search & discovery**: Dashboard summary (total count, per-subject breakdown linking to filtered lists, quick link to create a new entry), list and detail views with keyword search (title, description, tags), subject filtering, thumbnails, and related assignment recommendations.
- **Automatic GitHub backup**: Inside a detected Git repository, stages all changes (`git add -A`), checks for changes, and attempts `git commit` and `git push` via the local `git` CLI (skipping commit/push if nothing changed); no GitHub token is exposed to the frontend.
- **Optional AI auto-fill**: In folder mode, the browser skips excluded directories, lockfiles, and secret files (`.env`, `.env.*` except `.env.example`-style templates, private keys and certificates, `credentials.json`, `.npmrc`, `.ssh/`·`.aws/` files, etc.; see [`secretFiles.ts`](frontend/src/lib/secretFiles.ts)), picks up to 150 files, categorizes them, extracts Jupyter notebook output images locally, and sends text from code, notebook, and text files under 300 KB to the Gemini API (default) or Claude API to draft form fields. Skipped secret files are not sent, attached, saved, or uploaded for screenshots; the same rule applies to manually added code files, attachments, and images (manual selection only sees the file name, not its folder), and the skipped names are shown in the form. Always produces a draft that the user must review and save.
- **Dev-server screenshot**: Supports projects with a `dev` or `start` script in `package.json` and static HTML projects. Given a local project folder path, it captures screens via Puppeteer as run-result images; during folder analysis, if `package.json` or `.html` is detected, it also uploads the files to the backend and attempts capture automatically without clicking the screenshot button or saving, which may run `npm install` and the project's `dev`/`start` script. These child processes (npm, the dev server, Chromium) receive only an allowlist of environment variables ([`childEnv.js`](backend/src/lib/childEnv.js)), so backend API keys are not passed to them (proxy settings are still passed, and on Windows Puppeteer's own forced browser shutdown uses the full environment). The project still runs with your user account and can read files you can read, including the backend's `backend/.env`, its own `.env`, and your `~/.npmrc`, so capture only projects you trust. When capture finishes, fails, or times out, the backend stops `npm` together with the dev server it started (on Linux/macOS it kills the whole process group and waits for it to exit; on Windows it uses `taskkill /T /F`). For static HTML projects, the temporary file server only serves files whose real path, after following symbolic links, is inside the project folder.

**Role**: Solo project — designed and built by one person (`aa9800`).

---

## Screenshots

All screenshots show the app running locally on the author's own coursework in [`assignments/`](./assignments/) (11 entries). Thumbnails are each entry's saved result images, so some show a circuit simulator or the example data of that assignment.

![Assignment list with thumbnails, tags, search box and subject filter](docs/screenshots/01-list.png)
*List page: entry count (11) and cards with thumbnail, subject, title, date, and tags. Entries without a result image show `NO IMAGE`.*

| Search & Subject Filter | Assignment Detail View |
| :---: | :---: |
| ![Search combined with the subject filter](docs/screenshots/02-search-filter.png) | ![Assignment detail page with run result and code](docs/screenshots/03-detail.png) |
| *Keyword search combined with the "Python" subject filter, narrowing the list to 2 entries.* | *Detail page of a Next.js + FastAPI mini shopping cart assignment showing, in order, the recorded run result text, the saved result image, and syntax-highlighted code blocks.* |

| Upload Form | Mobile View (`390×844`) |
| :---: | :---: |
| ![Empty upload form](docs/screenshots/04-upload-form.png) | <img src="docs/screenshots/05-mobile-list.png" alt="Mobile list at 390x844" width="240" /> |
| *Upload form (opened, not submitted): shows the AI buttons, title, subject, date, tags, description, and the start of the code input; run results and remaining fields appear below the fold when scrolling. Clicking "AI auto-fill" on an empty form prompts for code/file input first, and backend analysis requires AI credentials.* | *List page rendered in a `390×844` mobile viewport.* |

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS | SPA UI, search/filter views, syntax-highlighted code display |
| **Backend** | Node.js (≥ 22.12), Express | REST API, file uploads, git CLI integration |
| **Storage** | Local file system (`assignments/` + `meta.json`) | Human-readable local storage with auto-generated per-entry `README.md` (optionally synced via Git) |
| **Automation** | Git CLI, Puppeteer | Automatic GitHub sync on save and dev-server screenshot capture |
| **AI (Optional)** | Gemini API (default) or Claude API (`@anthropic-ai/sdk`) | Draft auto-fill for assignment metadata |

---

## Quick Start

**Prerequisite**: Node.js `22.12` or newer (required by Puppeteer in `backend/`).

Run the backend and frontend in two separate terminals:

```bash
# Terminal 1 — Backend (http://localhost:4000)
cd backend
npm install
npm start
```

```bash
# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Requests to `/api` and `/files` are proxied to the backend on port `4000`. If you change the backend port with `PORT`, start the frontend with `API_PORT` set to the same value (e.g., `API_PORT=4011 npm run dev`).

> [!WARNING]
> **Git auto-push on save (`git add -A`)**: Inside any detected Git repository (even if you skip the optional Git setup or have no remote configured), saving, editing, or deleting stages **all** changes at the repository root (`git add -A`), checks for changes, and attempts `git commit` and `git push`. Use a separate clone or isolated repository when testing saves. Optional setup for GitHub auto-push and AI auto-fill (`backend/.env` based on [`backend/.env.example`](./backend/.env.example)) is detailed in the [Korean setup section](#5-실행-방법) below.

---

## Limitations & Caveats

> [!WARNING]
> **Git auto-push behavior (`git add -A`)**: Saving, editing, or deleting an entry locates the enclosing Git repository root (`git rev-parse --show-toplevel`) and—regardless of whether a remote is configured—first stages all changes (`git add -A`), checks for staged changes, and then attempts `git commit` and `git push` using your local git credentials (skipping commit/push if nothing changed). `git add -A` stages **every** change in that repository, not only the assignment entry. Even if you skip Git initialization, running inside an already-connected Git repository will still push on save. Browsing the list, search, and detail pages changes nothing. To test saving safely, use a separate clone or an isolated new Git repository with its own remote.

- **Puppeteer download size**: `npm install` in `backend/` downloads Chromium for Puppeteer (roughly 150–300 MB).
- **AI auto-fill credentials**: The backend checks for `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, or a local Anthropic auth profile (profile detection only checks whether files exist in the credentials directory; standalone API authentication with the profile alone is unverified). Without any of these configured, the AI buttons still appear in the form; clicking "AI auto-fill" on an empty form prompts for code/file input first, and submitting content to the backend returns a configuration error. All AI outputs are drafts only and require manual review and saving.
- **Screenshot cleanup edge cases**: After a capture the backend stops the dev server's process group (POSIX) or runs `taskkill /T /F` (Windows). Processes that move to a new session, a group that will not exit within 5 seconds (only a warning is logged), and a folder swapped for a symlink in the instant between the static server's path check and read are not handled. The Windows path has no automated test.
- **Not implemented (design only)**: While the dashboard already shows total assignment count and per-subject counts/ratios, extended statistics (per-tag/monthly counts, favorite ratio, `/api/stats` charts), version history, random review, per-subject learning logs, and code change history are documented in [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) as future ideas only.

---

## 한국어 설명

### 1. 프로젝트 개요

Study Archive는 학습 과제물을 계속 업로드하고, 나중에 다시 찾아볼 수 있도록 정리하며, 장기적으로 개인 학습 포트폴리오로 활용하기 위한 개인 학습 아카이브 웹 애플리케이션입니다. 단순 파일 보관소가 아니라 과제의 문제, 코드, 실행 결과, 이미지, 첨부파일, 배운 점·어려웠던 점을 한곳에서 관리하며, Git 저장소와 원격이 연결되어 있으면 저장 시 GitHub 저장소에도 자동으로 백업합니다.

- **역할**: 개인 프로젝트 (`aa9800`) 단독 설계 및 구현
- **과제 목록**: [지금까지의 과제 목록 보기 (`assignments/`)](./assignments/) — 과목별로 정리된 전체 목록이며, 과제를 저장·삭제할 때마다 자동 갱신됩니다.

### 2. 핵심 기능

| 영역 | 주요 내용 |
| :--- | :--- |
| **과제 업로드** | 제목, 과목, 작성일, 과제 설명, 코드(여러 코드 블록 지원), 실행 결과(텍스트·이미지), 문제 이미지, 첨부파일, 태그, 배운 점, 어려웠던 점 (등록 시 대표 이미지는 서버가 자동 결정) |
| **메인(대시보드) 및 탐색** | 메인에서 새 과제 등록 이동, 전체 과제 수 및 과목별 수·비율 요약(과목 클릭 시 해당 과목으로 필터링된 목록 이동), 최근 과제·전체 과제 보기, 카드에 제목·태그·대표 이미지 썸네일·즐겨찾기 표시, 제목·설명·태그 검색 및 과목 필터, 관련 과제 추천 |
| **과제 상세** | 문제 설명, 실행 결과(텍스트·이미지), 문법 강조 코드 블록, 이미지, 첨부파일, 배운 점·어려웠던 점, GitHub 링크 및 마지막 업로드 시간 |
| **편집 및 관리** | 기존 과제 수정·삭제, 기존 일반 이미지 중 대표 이미지 수동 지정(실행 결과 이미지가 없는 과제에만 적용되며, 실행 결과 이미지가 있으면 첫 번째 결과 이미지가 항상 우선), 즐겨찾기 저장 |
| **AI 자동 채우기 (선택)** | 코드·파일 붙여넣기 또는 폴더 선택 시 제목·과목·태그·설명·배운 점·어려웠던 점·실행 결과 초안 제안. 폴더 선택 시 제외 폴더·락파일·비밀 파일(`.env`, `.env.*`(`.env.example` 같은 예시 제외), 개인 키·인증서, `credentials.json`, `.npmrc` 등)을 건너뛰고 최대 150개 파일을 분류하며, Jupyter Notebook 출력 이미지를 로컬에서 추출한 뒤 300KB 미만 코드·노트북·문서 텍스트(`.md`, `.txt` 등)를 외부 AI에 전송(건너뛴 비밀 파일은 전송·첨부·저장·스크린샷 업로드하지 않으며, 수동으로 추가하는 코드 파일·첨부·이미지에도 같은 규칙을 적용하고(수동 선택은 폴더 없이 파일 이름만 판정) 제외한 파일 이름을 화면에 표시). 항상 초안이며 사용자가 확인 후 저장해야 반영 |
| **개발 서버 스크린샷** | `package.json`의 `dev`·`start` 스크립트가 있는 프로젝트와 정적 HTML 프로젝트를 지원. 로컬 경로를 입력하면 실행해 화면을 캡처하며, 폴더 분석 시 `package.json`이나 `.html`이 감지되면 촬영 버튼이나 과제 저장 없이 백엔드에 파일을 보내 자동 촬영을 시도(이 과정에서 `npm install`과 `dev`·`start` 스크립트가 실행될 수 있음). 이때 띄우는 npm·개발 서버·Chromium에는 허용 목록의 환경 변수만 넘겨([`childEnv.js`](backend/src/lib/childEnv.js)) 백엔드 API 키는 전달하지 않지만(프록시 설정은 전달하며, Windows에서 Puppeteer가 브라우저를 강제 종료할 때는 전체 환경을 씀), 프로젝트는 내 계정 권한으로 실행되어 내가 읽을 수 있는 파일(백엔드의 `backend/.env`, 프로젝트의 `.env`, `~/.npmrc` 등)을 읽을 수 있으므로 믿을 수 있는 프로젝트만 촬영. 촬영이 끝나거나 실패·시간 초과되면 띄운 `npm`과 그 아래 개발 서버를 함께 종료(Linux/macOS는 프로세스 그룹 전체를 끄고 종료를 기다리며, Windows는 `taskkill /T /F`). 정적 HTML 촬영용 임시 서버는 심볼릭 링크를 따라간 실제 경로가 프로젝트 폴더 안인 파일만 응답 |

### 3. GitHub 자동 업로드 및 폴더 구조

과제를 저장하면 백엔드가 로컬에 이미 인증된 `git` CLI(`gh auth login` 또는 credential manager)를 호출해 아래 순서로 동기화합니다. GitHub 토큰이나 인증 정보는 프론트엔드에 노출하지 않습니다.

1. `assignments/` 아래에 과제 데이터(`meta.json`), 코드, 이미지, 첨부파일 저장
2. GitHub에서 읽기 좋은 과제별 `README.md` 자동 생성·갱신
3. 감지된 Git 저장소 루트에서 원격 연결 여부와 관계없이 먼저 전체 변경을 스테이징(`git add -A`) → 변경 사항 확인 → 변경이 있으면 로컬 커밋(`git commit`)과 푸시(`git push`)를 시도하고 성공·실패 결과를 웹 화면에 표시(변경이 없으면 커밋·푸시 생략)

```text
assignments/
├── 01-someday-react와-typescript-기반-개인-버킷리스트-아카이브/
│   ├── meta.json      # 앱이 읽는 구조화된 데이터
│   ├── README.md      # GitHub에서 보기 좋은 사람용 요약 (자동 생성)
│   ├── code/
│   ├── images/
│   └── attachments/
├── 02-웹-퍼블리싱-기초-및-문서-자동화-검증-스크립트-모음/
└── ...
```

과제 폴더는 `assignments/` 바로 아래에 전체 공통 순번(`01-`, `02-`...)과 제목 슬러그 조합으로 생성되며, 과목 정보는 폴더 계층이 아니라 `meta.json`에 저장합니다.

### 4. 기술 스택

| 구분 | 사용 기술 |
| :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS |
| **Backend** | Node.js (22.12 이상), Express |
| **Storage** | 로컬 파일 시스템 (`assignments/` 폴더, `meta.json` 기반) |
| **Version Control** | Git, GitHub (백엔드에서 자동 `add`/`commit`/`push`) |
| **Screenshot** | Puppeteer (헤드리스 Chromium) |
| **AI (선택)** | Gemini API(무료, 기본) 또는 Claude API(`@anthropic-ai/sdk`, 대안) |

### 5. 실행 방법

Node.js **22.12 이상**이 필요합니다(백엔드 Puppeteer 요구사항).

#### 1) 백엔드 실행

```bash
cd backend
npm install
npm start
```

- API 서버는 `http://localhost:4000`에서 실행되며, `PORT` 환경변수로 변경할 수 있습니다.
- `npm install` 시 Puppeteer용 Chromium(약 150~300MB)이 함께 내려받아져 시간이 걸릴 수 있습니다.

#### 2) 프론트엔드 실행 (새 터미널)

```bash
cd frontend
npm install
npm run dev
```

- `http://localhost:5173`으로 접속합니다.
- `/api`, `/files`(업로드된 이미지·코드·첨부파일) 요청은 백엔드(4000번 포트)로 자동 프록시됩니다. 백엔드 포트를 바꿨다면 `API_PORT`를 같은 값으로 지정하세요(예: `API_PORT=4011 npm run dev`).

#### 3) (선택, 한 번만) GitHub 자동 업로드 설정

자동 업로드를 사용하려면 프로젝트 루트를 git 저장소로 초기화하고 원격 저장소를 연결해야 합니다(최초 한 번만 실행).

```bash
git init
git remote add origin <your-github-repo-url>
git branch -M main
git add -A
git commit -m "init"
git push -u origin main
```

git 저장소가 없는 폴더에서 이 단계를 건너뛰어도 과제 등록·수정·삭제는 로컬에서 정상 동작하며, GitHub 동기화 상태만 "실패"로 표시됩니다. 반대로 이미 원격 저장소가 연결된 git 저장소(상위 폴더 포함)에서 실행하면 이 단계를 건너뛰어도 저장할 때마다 실제로 `push`되므로 주의하세요.

#### 4) (선택) AI 자동 채우기 설정

```bash
cd backend
cp .env.example .env
```

`backend/.env` 파일의 `GEMINI_API_KEY=`에 [Google AI Studio](https://aistudio.google.com/apikey)에서 무료로 발급받은 키를 입력합니다(권장). API 키는 웹 화면 어디에도 입력하지 않고 로컬 `backend/.env` 파일로만 관리하며, `.env`는 `.gitignore`에 포함되어 커밋되지 않습니다.

- 대안으로 `ANTHROPIC_API_KEY` 또는 `ANTHROPIC_AUTH_TOKEN`을 설정하면 Claude API 경로를 사용합니다(Anthropic Console의 종량제 크레딧 필요, `claude.ai` 구독과 별개 과금). 로컬 Anthropic 인증 프로필은 인증 디렉터리 파일 존재 여부로 설정 감지에 포함되지만, 프로필 단독으로 실제 API 인증이 성공하는지는 미검증 상태입니다.
- 인증 정보를 설정하지 않아도 나머지 기능은 정상 동작합니다. 빈 양식에서 자동 채우기 버튼을 누르면 먼저 코드나 파일 입력 안내가 표시되며, 입력 후 백엔드 분석을 호출할 때 설정 오류가 반환됩니다.

### 6. 한계 및 주의사항

- **`git add -A` 주의**: 과제를 저장·수정·삭제할 때 백엔드가 `assignments/`를 포함하는 기존 Git 저장소 루트(`git rev-parse --show-toplevel`)를 찾아 원격 연결 여부와 관계없이 먼저 전체 변경을 스테이징(`git add -A`)하고, 변경 사항을 확인한 뒤 변경이 있으면 로컬 커밋(`git commit`)과 푸시(`git push`)를 시도합니다(변경이 없으면 커밋·푸시 생략). 해당 과제뿐 아니라 저장소의 모든 변경 사항이 함께 스테이징·푸시되므로, 저장 기능을 시험할 때는 원격만 새로 연결하는 것이 아니라 별도 클론이나 독립된 새 Git 저장소(별도 원격 포함)를 사용하세요. 목록·검색·상세 조회는 아무것도 변경하지 않습니다.
- **미구현 확장 항목(설계만)**: 대시보드에 전체 과제 수와 과목별 수·비율 요약은 구현되어 있으나, 태그별·월별 등록 수와 즐겨찾기 비율 등을 포함한 확장 학습 통계 대시보드(`/api/stats` 등), 과제 버전 기록, 랜덤 복습, 과목별 학습 기록, 코드 변경 이력은 이번 구현 범위에 포함되지 않았습니다. 자세한 설계 방향은 [`PROJECT_PLAN.md`](./PROJECT_PLAN.md)를 참고하세요.
