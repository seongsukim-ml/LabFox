---
name: orient
description: Understand the LabFox project structure, conventions, and codebase layout. Use this skill when onboarding to the project, when unsure where code lives, when you need to understand how components connect, or before making changes to unfamiliar areas.
---

# Orient

## Overview

Get oriented in the LabFox codebase quickly. This skill teaches you the project layout, architecture, key files, naming conventions, and common workflows so you can navigate confidently and make changes in the right places.

## When to Use

- First time working in this repo
- Before modifying an unfamiliar part of the codebase
- When asked "where does X live?" or "how does Y work?"
- When planning a new feature and need to know where code should go

---

## Project at a Glance

**LabFox** = slide-first research presentation app.
Philosophy: less text, stronger visuals.

```
React SPA (port 5173)  <──proxy──>  Express API (port 8787)
     │                                    │
  src/App.tsx                      server/index.js
  src/App.css                        │
  src/index.css                      ├── File System API
                                     ├── arXiv Extraction
                                     └── Static file serving
```

---

## Directory Map

```
LabFox/
├── src/                    # React frontend
│   ├── App.tsx             # Main component — file browser, editor, preview
│   ├── App.css             # All application styles (glassmorphism, layout)
│   ├── index.css           # CSS custom properties, fonts, global resets
│   ├── main.tsx            # React entry point
│   └── assets/             # Static assets (hero.png, etc.)
│
├── server/
│   └── index.js            # Express API — all backend logic in one file
│
├── public/                 # Vite public assets
│   ├── favicon.svg
│   └── icons.svg
│
├── images/                 # Brand assets
│   ├── base.png            # LabFox Research Fox mascot
│   └── logo.png            # LabFox logo
│
├── skills/                 # Claude skills for automation
│   ├── orient/             # This skill — project orientation
│   ├── extract-pdf-markdown/  # PDF-to-Markdown extraction
│   ├── git-manager/        # Git conventions and workflows
│   └── changelog/          # Version bump and release log management
│
├── docs/
│   └── reports/            # Decision records and milestone reports
│       └── YYYY-MM-DD-<topic>.md
│
├── TODO.md                 # Task tracker — grouped by target version
├── CHANGELOG.md            # Release log — updated on each version tag
├── CLAUDE.md               # Project rules and instructions
├── README.md               # Project documentation
├── package.json            # Dependencies and scripts
├── vite.config.ts          # Vite config with /api proxy
├── tsconfig.json           # TypeScript project references
├── eslint.config.js        # ESLint flat config
└── index.html              # HTML entry point
```

## Where Things Live

### "I need to change the UI"
→ `src/App.tsx` — single component handles the entire app (file tree, editor, preview).

### "I need to change styles"
→ `src/App.css` for component styles, `src/index.css` for design tokens and global resets.

### "I need to change API behavior"
→ `server/index.js` — all endpoints in one file. Proxy configured in `vite.config.ts`.

### "I need to add a new API endpoint"
→ Add handler in `server/index.js`. Frontend calls via `/api/...` which Vite proxies to `:8787`.

### "I need to change build/dev config"
→ `vite.config.ts` for build, `package.json` scripts for dev commands.

### "I need to add a new skill"
→ Create `skills/<name>/SKILL.md` with frontmatter (`name`, `description`). Optionally add `references/` and `scripts/` subdirectories.

### "I need to check what work is planned"
→ `TODO.md` — items grouped by version target. Check this before starting any work.

### "I need to record a decision or milestone"
→ `docs/reports/YYYY-MM-DD-<topic>.md` — write Summary, What Was Done, Decisions (table), Next Steps.

### "I need to see what shipped in a version"
→ `CHANGELOG.md` — categorized entries (Added/Changed/Fixed/Removed) per version.

---

## Project Management Flow

```
TODO.md                    CHANGELOG.md              docs/reports/
┌──────────┐              ┌──────────────┐           ┌──────────────────┐
│ Backlog  │              │              │           │                  │
│ Next     │──[work]──→   │ v0.2.0       │──[tag]──→ │ 2026-xx-xx-*.md  │
│ Icebox   │  [done ✓]    │  - Added ... │           │  Summary         │
└──────────┘              │  - Fixed ... │           │  Decisions       │
                          └──────────────┘           │  Next Steps      │
                                                     └──────────────────┘
```

1. **Before work** → check `TODO.md` for priorities and target version.
2. **After completing** → mark `[x]` in `TODO.md`.
3. **On release** → move done items to `CHANGELOG.md`, write report in `docs/reports/`.

---

## Architecture Details

### Frontend (React SPA)

The entire UI is in `src/App.tsx` as a single component with these logical sections:

| Section | What It Does |
|---------|-------------|
| **File Tree** (left panel) | Recursive tree navigator with lazy-loading directories |
| **Editor** (center panel) | Textarea for viewing/editing file content |
| **Preview** (right panel) | Live iframe preview for HTML files |
| **Status Bar** | File/folder counts, unsaved indicator |

Key patterns:
- **Tree state**: immutable updates via `patchNodeByPath()` recursive helper
- **Dirty state**: computed from `editorValue !== savedValue`
- **Responsive**: CSS media queries at 1220px and 860px breakpoints

### Backend (Express API)

`server/index.js` serves three concerns:

1. **File System API** (`/api/fs/*`)
   - List directories, read files, save files
   - Path traversal protection via `resolveWithinProject()`
   - Binary file detection (null bytes + byte ratio check)

2. **arXiv Extraction** (`POST /api/arxiv/extract`)
   - Parses arXiv URL/ID → fetches ar5iv HTML → scores tables → infers columns → returns bar chart data
   - Table scoring: `numericCells×2 + rowCount + caption?3:0 + colCount>=3?2:0 + numericDensity×8`

3. **Static Serving**
   - `/project-files/*` serves project files
   - `/*` serves React SPA in production

### Data Flow

```
User action in React
  → fetch('/api/...')
  → Vite proxy (dev) or Express direct (prod)
  → server/index.js handler
  → Response → React state update → UI re-render
```

---

## Design Tokens

Defined in `src/index.css` as CSS custom properties:

```css
--paper-base: #f5eedf;       /* warm beige background */
--ink-strong: #241f19;        /* primary text */
--ink-muted: #6f6254;         /* secondary text */
--line-soft: rgba(125,99,71,0.26);  /* dividers */
```

Fonts: Prata (serif display), Sora (sans body), JetBrains Mono (code).

---

## Common Commands

```bash
npm install              # Install dependencies
npm run dev              # Start dev (frontend + backend)
npm run dev:client       # Frontend only (Vite, port 5173)
npm run dev:server       # Backend only (Node --watch, port 8787)
npm run build            # TypeScript compile + Vite build
npm run lint             # ESLint check
npm start                # Production server (port 8787)
```

---

## Conventions to Follow

1. **Commit messages**: `<type>: <summary>` — types: feat, fix, refactor, docs, style, test, chore, perf
2. **Branch names**: `<type>/<short-slug>` — lowercase, hyphens, max 4 words
3. **Language**: user-facing copy in English
4. **Style**: visual-first, avoid text-heavy UI
5. **Git safety**: non-destructive ops, stage files by name, never commit secrets
6. **Branching**: `main` (releases) ← `dev` (integration) ← `<type>/<slug>` (topic)
7. **ToDo**: check `TODO.md` before starting, update after completing
8. **Reports**: write `docs/reports/YYYY-MM-DD-<topic>.md` on milestones
9. **Validation**: run `npm run lint && npm run build` before handoff

---

## Orientation Checklist

When starting work on this project, verify you understand:

- [ ] The 3-panel layout in `src/App.tsx` (tree / editor / preview)
- [ ] API endpoints in `server/index.js` and the proxy setup
- [ ] The design token system in `src/index.css`
- [ ] Git conventions from `skills/git-manager/SKILL.md`
- [ ] Branching strategy: `main` ← `dev` ← topic branches
- [ ] ToDo and report workflow (`TODO.md`, `docs/reports/`, `CHANGELOG.md`)
- [ ] How to run dev, lint, and build
- [ ] Where to add new features (frontend vs backend vs new skill)

## Resources

- Project rules: `CLAUDE.md`
- Git conventions: `skills/git-manager/SKILL.md`
- Changelog skill: `skills/changelog/SKILL.md`
- PDF extraction: `skills/extract-pdf-markdown/SKILL.md`
- Architecture reference: `skills/orient/references/architecture.md`
- Task tracker: `TODO.md`
- Release log: `CHANGELOG.md`
- Reports: `docs/reports/`
