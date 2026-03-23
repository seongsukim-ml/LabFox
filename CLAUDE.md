# CLAUDE.md

## Project

LabFox is a slide-first web app for research presentations.
Core philosophy: **less text, stronger visuals.**

Main capabilities:

- Slide-by-slide annotations
- Image/GIF upload
- Speaker notes with reasoning traces
- arXiv URL -> inferred main table -> generated HTML/CSS bar chart
- File browser with live HTML preview

## Stack

| Layer | Tech | Path |
|-------|------|------|
| Frontend | React 19 + TypeScript | `src/` |
| Backend | Express 5 + Cheerio | `server/index.js` |
| Build | Vite 8 | `vite.config.ts` |
| Lint | ESLint 9 + typescript-eslint | `eslint.config.js` |

## Local Setup

```bash
npm install
npm run dev          # Frontend :5173 + API :8787
```

Production:

```bash
npm run build
npm run start        # Serves SPA + API from :8787
```

## Important Paths

| What | Where |
|------|-------|
| Main React component | `src/App.tsx` |
| Application styles | `src/App.css` |
| Global styles / tokens | `src/index.css` |
| API server | `server/index.js` |
| Brand images | `images/base.png`, `images/logo.png` |
| Skills | `skills/` |
| ToDo tracker | `TODO.md` |
| Release log | `CHANGELOG.md` |
| Reports | `docs/reports/` |

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/fs/list?dir=` | List directory contents |
| `GET` | `/api/fs/file?path=` | Read file content |
| `PUT` | `/api/fs/file` | Save file `{ path, content }` |
| `POST` | `/api/arxiv/extract` | Extract table from arXiv paper `{ url }` |
| `GET` | `/api/health` | Health check |
| `GET` | `/project-files/*` | Serve project files (no-store cache) |

## Design System

- **Colors:** warm beige palette — base `#f5eedf`, ink `#241f19`, muted `#6f6254`
- **Fonts:** Prata (display), Sora (body), JetBrains Mono (code)
- **Effects:** glassmorphism, backdrop blur, animated gradient background
- **Layout:** responsive 3-column (tree / editor / preview) -> 2-col -> 1-col

## Git & Version Rules

### Branching

```
main  ← stable releases only (tagged v*.*.*)
 └── dev  ← development integration branch
      └── <type>/<slug>  ← topic branches
```

- **Never commit directly to `main`**. All changes flow `topic → dev → main`.
- Topic branches are created from `dev` and merged back into `dev`.
- Quick single-commit fixes (typos, config) may go directly on `dev`.
- When `dev` is stable: merge into `main`, tag with semver, push tag.

### Versioning (semver)

- **patch** (`v0.1.1`): bug fixes only
- **minor** (`v0.2.0`): new features, backward compatible
- **major** (`v1.0.0`): breaking changes
- Before releasing, **ask the user** if a version bump is appropriate.
- After tagging, update `CHANGELOG.md` via the `changelog` skill.

### Commit & Staging

1. Follow commit convention: `<type>: <summary>` (feat, fix, refactor, docs, style, test, chore, perf).
2. Branch naming: `<type>/<short-slug>` (lowercase, hyphens only, max 4 words).
3. Stage files **by name** — avoid `git add .` or `git add -A`.
4. Never commit `.env`, secrets, `node_modules/`, `dist/`, `.DS_Store`.

## ToDo & Report Management

### ToDo (`TODO.md`)

- **Single source of truth** for all planned work.
- Items grouped by target version (`Next (v0.x.0)`, `Backlog`, `Icebox`).
- When starting a task, check `TODO.md` first for context and priorities.
- When completing a task, mark `[x]`. On release, move done items to `CHANGELOG.md`.
- When dropping a task, mark `[-]` with a brief reason.

### Reports (`docs/reports/`)

- Write a report when: a milestone ships, a significant decision is made, or an investigation concludes.
- File naming: `YYYY-MM-DD-<topic>.md` (e.g., `2026-03-25-slide-annotation-design.md`).
- Structure: Summary → What Was Done → Decisions (table) → Next Steps.
- Keep reports concise — focus on **why** decisions were made, not just what.

### Workflow Integration

1. Before starting work → check `TODO.md` for priorities.
2. After completing a feature → update `TODO.md` (`[x]`).
3. When version bump happens → move done items to `CHANGELOG.md`, write a report in `docs/reports/`.
4. Proactively suggest writing a report when a significant chunk of work is finished.

## Development Rules

1. Keep all user-facing copy in **English** by default.
2. Preserve the **visual-first** presentation style — avoid text-heavy UI.
3. Prefer **non-destructive** Git operations unless explicitly requested.
4. Do **not** remove unrelated user changes.

## Validation Before Handoff

Always run before merging or handing off:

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
- Process: fetch ar5iv HTML -> score all tables (numeric density, row count, caption) -> select best -> infer label/value columns -> return top 8 bars
- Extraction can fail for papers without compatible HTML/table structure.

## Skills

Available skills in `skills/` directory:

| Skill | Purpose |
|-------|---------|
| `orient` | Understand project structure, conventions, and how to navigate |
| `extract-pdf-markdown` | Convert PDFs to Markdown with MinerU CLI |
| `git-manager` | Enforce Git conventions and safely manage the repo |
| `changelog` | Manage CHANGELOG.md, suggest version bumps, write release logs |
| `run-dev` | Start the LabFox dev server with dependency/port checks and health verification |
