# Study Archive

![Frontend: React + TypeScript](https://img.shields.io/badge/Frontend-React_%2B_TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)
![Backend: Node.js + Express](https://img.shields.io/badge/Backend-Node.js_%2B_Express-339933?style=flat-square&logo=node.js&logoColor=white)
![Role: Solo Project](https://img.shields.io/badge/Role-Solo_Project-4A5568?style=flat-square)

A personal web app for archiving coursework—problems, code, run results, images, attachments, and lessons learned—in one place, with automatic GitHub backup on save.

[Browse Archived Assignments (`assignments/`)](./assignments/) · [Project Plan (`PROJECT_PLAN.md`)](./PROJECT_PLAN.md) · [한국어 설명](#한국어-설명)

---

## Overview & Key Features

Study Archive organizes personal study assignments on the local file system (`assignments/`) and automatically commits and pushes changes to GitHub whenever an entry is saved, edited, or deleted.

- **Assignment management**: Upload, edit, delete, and favorite entries with title, subject, date, description, multi-block code (syntax highlighted), run results (text + images), attachments, tags, lessons learned, and difficulties.
- **Search & discovery**: List and detail views with keyword search (title, description, tags), subject filtering, thumbnails, and related assignment recommendations.
- **Automatic GitHub backup**: Runs `git add`, `commit`, and `push` via the already-authenticated local `git` CLI on save; no GitHub token is exposed to the frontend.
- **Optional AI auto-fill**: Uses the Gemini API (default) or Claude API to draft form fields from pasted code, files, or an entire folder (including Jupyter notebook output images). Always produces a draft that the user must review and save.
- **Dev-server screenshot**: Given a local project folder path, launches the project and captures its screen via Puppeteer as a run-result image.

**Role**: Solo project — designed and built by one person (`aa9800`).

---

## Screenshots

All screenshots show the app running locally on the author's own coursework in [`assignments/`](./assignments/) (11 entries). Thumbnails are each entry's saved result images, so some show a circuit simulator or the example data of that assignment.

![Assignment list with thumbnails, tags, search box and subject filter](docs/screenshots/01-list.png)
*List page: entry count (11) and cards with thumbnail, subject, date, and tags. Entries without a result image show `NO IMAGE`.*

| Search & Subject Filter | Assignment Detail View |
| :---: | :---: |
| ![Search combined with the subject filter](docs/screenshots/02-search-filter.png) | ![Assignment detail page with run result and code](docs/screenshots/03-detail.png) |
| *Keyword search combined with the "Python" subject filter, narrowing the list to 2 entries.* | *Detail page of a Next.js + FastAPI mini shopping cart assignment showing run result text, saved result image, and syntax-highlighted code blocks.* |

| Upload Form | Mobile View (`390×844`) |
| :---: | :---: |
| ![Empty upload form](docs/screenshots/04-upload-form.png) | <img src="docs/screenshots/05-mobile-list.png" alt="Mobile list at 390x844" width="240" /> |
| *Upload form (opened, not submitted). AI auto-fill buttons are shown but require an API key.* | *List page rendered in a `390×844` mobile viewport.* |

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, TypeScript, Tailwind CSS | SPA UI, search/filter views, syntax-highlighted code display |
| **Backend** | Node.js (≥ 22.12), Express | REST API, file uploads, git CLI integration |
| **Storage** | Local file system (`assignments/` + `meta.json`) | Human-readable, git-tracked storage with auto-generated per-entry `README.md` |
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

> Optional configuration for GitHub auto-push and AI auto-fill (`backend/.env` based on [`backend/.env.example`](./backend/.env.example)) is detailed in the [Korean setup section](#5-실행-방법) below.

---

## Limitations & Caveats

> [!WARNING]
> **Git auto-push behavior (`git add -A`)**: Saving, editing, or deleting an entry runs `git add -A`, `git commit`, and `git push` at the root of the repository containing `assignments/`, using your local git credentials. `git add -A` stages **every** change in that repository, not only the assignment entry. Browsing the list, search, and detail pages changes nothing. To test saving safely, use your own clone or a fresh repository with its own remote.

- **Puppeteer download size**: `npm install` in `backend/` downloads Chromium for Puppeteer (roughly 150–300 MB).
- **AI auto-fill requires an API key**: Without a key in `backend/.env`, the AI buttons still appear in the form and return a configuration error when clicked. All AI outputs are drafts only and require manual review and saving.
- **Not implemented (design only)**: Version history, random review, learning statistics, per-subject learning logs, and code change history are documented in [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) as future ideas only.

---

## 한국어 설명

### 1. 프로젝트 개요

Study Archive는 학습 과제물을 계속 업로드하고, 나중에 다시 찾아볼 수 있도록 정리하는 개인 학습 아카이브 웹 애플리케이션입니다. 단순 파일 보관소가 아니라 과제의 문제, 코드, 실행 결과, 이미지, 첨부파일, 배운 점·어려웠던 점을 한곳에서 관리하며, 저장 시 GitHub 저장소에도 자동으로 백업합니다.

- **역할**: 개인 프로젝트 (`aa9800`) 단독 설계 및 구현
- **과제 목록**: [지금까지의 과제 목록 보기 (`assignments/`)](./assignments/) — 과목별로 정리된 전체 목록이며, 과제를 저장·삭제할 때마다 자동 갱신됩니다.

### 2. 핵심 기능

| 영역 | 주요 내용 |
| :--- | :--- |
| **과제 업로드** | 제목, 과목, 작성일, 과제 설명, 코드(여러 코드 블록 지원), 실행 결과(텍스트·이미지), 문제 이미지, 대표 이미지, 첨부파일, 태그, 배운 점, 어려웠던 점 |
| **목록 및 탐색** | 전체 과제·최근 과제 보기, 과목별 분류, 태그·대표 이미지 썸네일·즐겨찾기 표시, 제목·설명·태그 검색 및 과목 필터, 관련 과제 추천 |
| **과제 상세** | 문제 설명, 문법 강조 코드 블록, 실행 결과, 이미지, 첨부파일, 배운 점·어려웠던 점, GitHub 링크 및 마지막 업로드 시간 |
| **편집 및 관리** | 기존 과제 수정·삭제, 즐겨찾기 저장 |
| **AI 자동 채우기 (선택)** | 코드·파일 붙여넣기 또는 폴더 전체 선택 시 제목·과목·태그·설명·배운 점·어려웠던 점·실행 결과 초안 제안(폴더 내 코드·이미지·첨부파일 자동 분류, Jupyter Notebook 출력 이미지 추출 포함). 항상 초안이며 사용자가 확인 후 저장해야 반영 |
| **개발 서버 스크린샷** | 로컬 프로젝트 폴더 경로를 입력하면 직접 실행해 화면을 캡처하고 실행 결과 이미지로 추가 |

### 3. GitHub 자동 업로드 및 폴더 구조

과제를 저장하면 백엔드가 로컬에 이미 인증된 `git` CLI(`gh auth login` 또는 credential manager)를 호출해 아래 순서로 동기화합니다. GitHub 토큰이나 인증 정보는 프론트엔드에 노출하지 않습니다.

1. `assignments/` 아래에 과제 데이터(`meta.json`), 코드, 이미지, 첨부파일 저장
2. GitHub에서 읽기 좋은 과제별 `README.md` 자동 생성·갱신
3. `git add` → `git commit` → `git push` 실행 후 성공·실패 결과를 웹 화면에 표시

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

#### 3) (선택) GitHub 자동 업로드 설정

자동 업로드를 사용하려면 프로젝트 루트를 git 저장소로 초기화하고 원격 저장소를 연결해야 합니다.

```bash
git init
git remote add origin <your-github-repo-url>
git branch -M main
git add -A
git commit -m "init"
git push -u origin main
```

이 단계를 건너뛰어도 과제 등록·수정·삭제는 로컬에서 정상 동작하며, GitHub 동기화 상태만 "실패"로 표시됩니다.

#### 4) (선택) AI 자동 채우기 설정

```bash
cd backend
cp .env.example .env
```

`backend/.env` 파일의 `GEMINI_API_KEY=`에 [Google AI Studio](https://aistudio.google.com/apikey)에서 무료로 발급받은 키를 입력합니다(권장). 키는 로컬 파일로만 관리하며 `.env`는 `.gitignore`에 포함되어 커밋되지 않습니다.

- 대안으로 `ANTHROPIC_API_KEY`를 설정하면 Claude API로 동작하지만, Anthropic Console의 종량제 크레딧이 필요합니다(`claude.ai` 구독과 별개 과금).
- 키를 설정하지 않아도 나머지 기능은 정상 동작하며, 자동 채우기 버튼 클릭 시 백엔드가 설정 오류를 반환합니다.

### 6. 한계 및 주의사항

- **`git add -A` 주의**: 과제를 저장·수정·삭제할 때 `assignments/`가 포함된 저장소 루트에서 `git add -A`, `git commit`, `git push`가 실행됩니다. 해당 과제뿐 아니라 저장소의 모든 변경 사항이 함께 스테이징·푸시되므로, 저장 기능을 시험할 때는 별도 클론이나 새 원격 저장소를 사용하세요. 목록·검색·상세 조회는 아무것도 변경하지 않습니다.
- **미구현 확장 항목(설계만)**: 과제 버전 기록, 랜덤 복습, 학습 통계, 과목별 학습 기록, 코드 변경 이력은 이번 구현 범위에 포함되지 않았습니다. 자세한 설계 방향은 [`PROJECT_PLAN.md`](./PROJECT_PLAN.md)를 참고하세요.
