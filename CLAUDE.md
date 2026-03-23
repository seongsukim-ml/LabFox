# CLAUDE.md

## Project

LabFox is a slide-first web app for AI-assisted research presentations.
Principle: "less text, stronger visuals."

### Core Capabilities

- Slide-by-slide annotations (Needs Fix, Idea, Question)
- Image/GIF upload with preview
- Speaker notes with reasoning traces
- arXiv URL -> inferred main table -> generated HTML/CSS bar chart
- File browser with in-app code/text editor
- HTML live preview

## Stack

| Layer    | Tech                          | Path             |
| -------- | ----------------------------- | ---------------- |
| Frontend | React 19 + TypeScript + Vite 8 | `src/`           |
| Backend  | Express 5 + Cheerio           | `server/index.js`|
| Build    | Vite                          | `vite.config.ts` |
| Lint     | ESLint (TS + React)           | `eslint.config.js`|

## Local Setup

```bash
npm install
npm run dev          # starts both frontend + API concurrently
```

- Frontend dev server: `http://localhost:5173`
- API server: `http://localhost:8787`
- Vite proxies `/api` -> `http://localhost:8787` in dev mode

Production:

```bash
npm run build        # tsc + vite build -> dist/
npm run start        # serves dist/ via Express
```

## Important Paths

- Frontend entry: `src/main.tsx`
- Frontend app: `src/App.tsx` (file browser + editor + preview)
- Frontend styles: `src/App.css`, `src/index.css`
- API server: `server/index.js`
- Static assets: `public/favicon.svg`, `public/icons.svg`
- Brand images: `images/base.png`, `images/logo.png`
- Skills: `skills/git-manager/`, `skills/git-upload/`, `skills/extract-pdf-markdown/`

## API Endpoints

| Method | Path                  | Description                    |
| ------ | --------------------- | ------------------------------ |
| GET    | `/api/health`         | Health check                   |
| GET    | `/api/fs/list?dir=`   | List directory contents        |
| GET    | `/api/fs/file?path=`  | Read file content              |
| PUT    | `/api/fs/file`        | Save file `{path, content}`    |
| POST   | `/api/arxiv/extract`  | Extract table `{url}`          |

## Design System

- Fonts: Fraunces (serif), Manrope (sans)
- Palette: `--paper` (#efe9db), `--ink-strong`, `--accent` (#ff7a33), `--accent-soft` (#ffc163)
- Layout: responsive 3-column grid (tree | editor | preview)

## Development Rules

- Keep all user-facing copy in **English** by default.
- Preserve the visual-first presentation style.
- Prefer **non-destructive Git operations** unless explicitly requested.
- Do not remove unrelated user changes.
- Run validation before any handoff (see below).

## Validation Before Handoff

```bash
npm run lint
npm run build
```

If API behavior was changed, also validate:

```bash
curl -s http://localhost:8787/api/health
```

## Git Workflow

- Remote: `origin` -> `https://github.com/seongsukim-ml/LabFox`
- Main branch: `main`
- Feature branches: `feat/<topic>`, `fix/<topic>`, `chore/<topic>`
- Commit message style: `type: short summary` (e.g. `feat: add slide annotation panel`)
- Always run `npm run lint && npm run build` before pushing.
- Use `skills/git-upload/` skill for guided commit + push workflow.

## arXiv Extraction Notes

- Endpoint: `POST /api/arxiv/extract`
- Input: `{ "url": "https://arxiv.org/abs/<id>" }`
- The server uses ar5iv HTML tables and heuristics to infer a chartable table.
- Extraction can fail for papers without compatible HTML/table structure.
- Returns: `arxivId`, `paperTitle`, `sourceUrl`, `tableCaption`, `bars[]`, `inferredColumns`
