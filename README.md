# Study Archive

## English summary

Study Archive is a personal web app for uploading and organizing coursework so it can be reviewed later. For each assignment it keeps the problem, code, run results, images, attachments and lessons learned in one place, and on save it also commits and pushes the assignment to a GitHub repository as a running backup.

**Key features**
- Assignment upload with title, subject, description, code, run result, images, attachments, tags, lessons learned and difficulties.
- List, detail view, search (title, description, tag, subject filter), favorites, edit and delete.
- Automatic GitHub upload on save (`git add`, `commit`, `push`) using the already authenticated local git CLI; no token is exposed to the frontend.
- Optional "auto-fill with AI" (Gemini API by default, Claude API as an alternative) that drafts form fields; the user must review and save.
- Dev-server screenshot: enter a project folder path and the app runs it and captures the screen as a result image.

**Tech stack**: React, Vite, TypeScript, Tailwind CSS, Node.js, Express, local file system (`assignments/` with `meta.json`), Git and GitHub, Puppeteer.

Solo project: designed and built by one person (aa9800).

## Screenshots

All screenshots show the app running locally on the author's own coursework in `assignments/` (11 entries). Thumbnails are each entry's saved result images, so some show a circuit simulator or the example data of that assignment.

![Assignment list with thumbnails, tags, search box and subject filter](docs/screenshots/01-list.png)
*List page: the entry count (11) and the first cards with thumbnail, subject, date and tags. Entries without a result image show NO IMAGE.*

![Search combined with the subject filter](docs/screenshots/02-search-filter.png)
*Search for a keyword combined with the subject filter "Python"; the list narrows to 2 entries.*

![Assignment detail page with run result and code](docs/screenshots/03-detail.png)
*Detail page of a Next.js + FastAPI mini shopping cart assignment: the recorded run result text, the saved result image, then the code blocks with syntax highlighting.*

![Empty upload form](docs/screenshots/04-upload-form.png)
*Upload form, opened but not submitted (title, subject, date, tags, description, code, results). The AI auto-fill buttons are shown but need an API key.*

![Mobile list at 390x844](docs/screenshots/05-mobile-list.png)
*List page in a 390x844 mobile viewport.*

## Quick start

Requires Node.js 22.12 or newer (Puppeteer in the backend needs it). Run the backend and the frontend in two terminals.
```bash
cd backend
npm install
npm start
```
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173. The API runs on port 4000 (`PORT` env var changes it; if you do, start the frontend with `API_PORT` set to the same value so the dev proxy follows).

Warning: saving, editing or deleting an entry runs `git add -A`, `git commit` and `git push` at the root of the repository that contains `assignments/`, using your local git credentials. `git add -A` stages every change in that repository, not only the entry. Browsing the list, search and detail pages changes nothing. To try saving safely, use your own clone or a fresh repository with its own remote.

Optional setup (AI auto-fill key, GitHub sync) is described in the Korean section below. `npm install` in `backend/` also downloads Chromium for Puppeteer (roughly 150-300 MB).

_한국어 설명은 아래에 있습니다._


## 1. 프로젝트 개요

Study Archive는 내가 만든 학습 과제물을 계속 업로드하고,
나중에 다시 확인할 수 있도록 정리하는 개인 학습 아카이브 웹이다.

단순한 파일 보관소가 아니라
과제의 문제, 코드, 실행 결과, 이미지, 첨부파일, 배운 점을
한 곳에서 함께 확인할 수 있도록 한다.

또한 과제를 저장할 때 GitHub 저장소에도 자동으로 업로드하여
학습 결과물을 지속적으로 백업하고 기록한다.

**[지금까지의 과제 목록 보기](./assignments/)** — 과목별로 정리된 전체 목록이며,
과제를 저장/삭제할 때마다 자동으로 최신 상태로 갱신된다.

---

## 2. 핵심 목표

1. 지금까지 만든 과제물을 한 곳에서 확인
2. 앞으로 새로운 과제물을 계속 추가
3. 과제별 코드, 이미지, 파일, 메모를 함께 보관
4. 과목과 태그를 이용해 쉽게 탐색
5. 저장한 과제물을 GitHub에도 자동 업로드
6. 장기적으로 개인 학습 포트폴리오로 활용

---

## 3. 핵심 기능

### 과제 업로드
- 제목 / 과목 / 작성일 / 과제 설명 / 코드 / 실행 결과
- 문제 이미지 / 첨부파일 / 태그 / 배운 점 / 어려웠던 점

### 과제 목록
- 전체 과제 보기 / 최근 과제 / 과목별 분류 / 태그 표시 / 대표 이미지 썸네일

### 과제 상세
- 문제 설명 / 코드 / 실행 결과 / 이미지 / 첨부파일
- 배운 점 / 어려웠던 점 / GitHub 링크 / 마지막 GitHub 업로드 시간

### 검색
- 제목 검색 / 설명 검색 / 태그 검색 / 과목 필터

### 즐겨찾기
- 중요한 과제 또는 다시 보고 싶은 과제 저장

### 수정 / 삭제
- 기존 과제 수정 / 과제 삭제

---

## 4. GitHub 자동 업로드

과제를 저장하면 다음 작업을 수행한다.

1. 과제 데이터를 로컬 프로젝트 폴더(`assignments/`)에 저장
2. 코드 파일 저장
3. 이미지 및 첨부파일 저장
4. 과제별 `README.md` 생성 또는 업데이트
5. `git add`
6. `git commit`
7. `git push`
8. 성공 또는 실패 결과를 웹에 표시

GitHub 토큰이나 인증 정보는 프론트엔드에 노출하지 않는다. 백엔드가 로컬에
이미 인증된 git CLI(`gh auth login` 또는 credential manager로 설정됨)를
그대로 호출만 한다.

---

## 5. 과제 폴더 구조

```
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

과제 폴더는 `assignments/` 바로 아래에 만들고, 이름은 전체 과제 공통 순번(`01-`, `02-`...)과 제목 슬러그로 정한다. 과목은 폴더가 아니라 `meta.json`의 값으로 저장한다.

---

## 6. 메인 화면

```
Study Archive                              [+ 새 과제]

최근 과제
[카드] [카드] [카드] ...

과목
Python  HTML/CSS  JavaScript  기타       (클릭 시 해당 과목으로 필터링)

전체 과제
[카드] [카드] [카드] ...
```

과제 카드에는 대표 이미지, 제목, 과목, 작성일, 태그, 즐겨찾기 여부를 표시한다.

---

## 7. 추가 기능

이번 버전에 포함: 태그 · 배운 점 · 어려웠던 점 · 실행 결과(텍스트+이미지) · 대표
이미지 · 즐겨찾기 · 검색 · GitHub 링크 및 마지막 업로드 시간 · 코드 문법 강조(여러
코드 블록 지원) · 관련 과제 추천 · **AI로 자동 채우기**(코드/파일을 붙여넣거나
폴더를 통째로 선택하면 제목/과목/태그/설명/배운 점/어려웠던 점/실행 결과까지 AI가
제안, 폴더는 코드·이미지·첨부파일도 자동 분류, 주피터 노트북은 출력 이미지까지
추출 — 항상 초안일 뿐이며 사용자가 확인 후 직접 저장해야 반영됨) · **개발 서버
스크린샷**(일반 프로젝트 폴더 경로를 입력하면 실제로 실행해서 화면을 캡처해
실행 결과 이미지로 넣어줌)

추후 확장(설계만, 이번 구현 범위 아님): 과제 버전 기록 · 랜덤 복습 ·
학습 통계 · 과목별 학습 기록 · 코드 변경 이력

자세한 내용은 [PROJECT_PLAN.md](./PROJECT_PLAN.md) 참고.

---

## 8. 기술 스택

- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **Backend**: Node.js + Express
- **Storage**: 로컬 파일 시스템 (`assignments/` 폴더, meta.json 기반)
- **Version Control**: Git + GitHub (백엔드에서 자동 add/commit/push)
- **AI**: Gemini API(무료, 기본) 또는 Claude API(`@anthropic-ai/sdk`, 대안) — 등록 폼 자동 채우기 초안 제안 (선택 기능)

---

## 9. 실행 방법

### 0. (한 번만) GitHub 자동 업로드를 쓰려면 git 저장소로 초기화

```bash
git init
git remote add origin <your-github-repo-url>
git branch -M main
git add -A
git commit -m "init"
git push -u origin main
```

이 단계를 건너뛰면 과제 등록/수정/삭제는 정상 동작하지만, GitHub 동기화는
계속 "실패"로 표시된다. 반대로 이미 원격 저장소가 연결된 폴더에서 실행하면
저장할 때마다 실제로 `push`되므로 주의한다.

### 0-1. (선택) "AI로 자동 채우기"를 쓰려면

```bash
cd backend
cp .env.example .env
```

`backend/.env`를 열어 `GEMINI_API_KEY=`에 [Google AI Studio](https://aistudio.google.com/apikey)에서
**무료로** 발급받은 Gemini API 키를 붙여넣는다 (권장 방법). 이 값은 웹 화면
어디에도 입력하지 않고 로컬 파일로만 관리하며, `.env`는 `.gitignore`에
포함돼 있어 git에 커밋되지 않는다. 설정하지 않아도 나머지 기능은 그대로
동작한다. 자동 채우기 버튼은 그대로 보이며, 키 없이 누르면 백엔드가 설정 오류를 돌려준다.

(대안: `ANTHROPIC_API_KEY`를 대신 채우면 Claude API로 동작하지만, 이건
Anthropic Console의 종량제 크레딧이 필요하다 — claude.ai 구독과는 별개 과금.)

### 1. 백엔드 실행

```bash
cd backend
npm install
npm start
```

`http://localhost:4000` 에서 API 서버가 실행된다. 포트는 `PORT` 환경변수로 바꿀 수 있다.

(참고: `npm install`이 헤드리스 브라우저(Puppeteer, "개발 서버 스크린샷" 기능용)의
Chromium까지 같이 받아서 150~300MB 정도로 좀 크고 시간이 걸릴 수 있다.)

### 2. 프론트엔드 실행 (새 터미널)

```bash
cd frontend
npm install
npm run dev
```

`http://localhost:5173` 접속. `/api`, `/files`(업로드된 이미지/코드/첨부파일) 요청은
자동으로 백엔드(4000번 포트)로 프록시된다. 백엔드 포트를 바꿨다면 `API_PORT`를
같은 값으로 지정해 프론트엔드를 실행한다 (예: `API_PORT=4011 npm run dev`).
