# CLAUDE.md

## Project

LabFox is a slide-first web app for research presentations.
Main capabilities include:

- Slide-by-slide annotations
- Image/GIF upload
- Speaker notes with reasoning traces
- arXiv URL -> inferred main table -> generated HTML/CSS bar chart

## Stack

- Frontend: React + TypeScript + Vite (`src/`)
- Backend: Express + Cheerio (`server/index.js`)
- Build tool: Vite

## Local Setup

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- API server: `http://localhost:8787`

Production:

```bash
npm run build
npm run start
```

## Important Paths

- Frontend app: `src/App.tsx`
- Frontend styles: `src/App.css`, `src/index.css`
- API server: `server/index.js`
- Project overview: `README.md`
- Brand images: `images/base.png`, `images/logo.png`

## Development Rules

- Keep all user-facing copy in English by default.
- Preserve the visual-first presentation style.
- Prefer non-destructive Git operations unless explicitly requested.
- Do not remove unrelated user changes.

## Validation Before Handoff

Run:

```bash
npm run lint
npm run build
```

If API behavior was changed, also validate:

```bash
curl -s http://localhost:8787/api/health
```

## arXiv Extraction Notes

- Endpoint: `POST /api/arxiv/extract`
- Input: `{ "url": "https://arxiv.org/abs/<id>" }`
- The server uses ar5iv HTML tables and heuristics to infer a chartable table.
- Extraction can fail for papers without compatible HTML/table structure.
