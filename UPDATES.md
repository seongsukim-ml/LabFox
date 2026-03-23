# Update Notes

> Project changelog. Newest entries first.
> Each entry records what changed, when, and why.

---

## [2026-03-23] Add update-notes skill and rule

**Type:** chore

Add a structured workflow for managing project update notes, plus a rule that enforces logging after meaningful code changes.

### Changes
- Add `skills/update-notes/SKILL.md` with record, list, release summary, and date-range workflows
- Add `skills/update-notes/references/template.md` with standard header
- Add `.claude/rules/update-notes.md` to enforce logging on `src/**`, `server/**`, `package.json` changes

## [2026-03-23] Add workspace folder management for projects and meetings

**Type:** feature

Enable organizing work into separate project and meeting directories, with API endpoints and frontend UI for creating and browsing them.

### Changes
- Add `GET /api/workspace/list` and `POST /api/workspace/create` endpoints in `server/index.js`
- Add workspace bar UI with Projects/Meetings tabs, folder creation input, and folder list in `src/App.tsx`
- Add workspace bar styles in `src/App.css`
- Add `workspace/` to `.gitignore`

## [2026-03-23] Rewrite README.md

**Type:** docs

Restructure README with logo, feature table, project structure diagram, and full API reference.

### Changes
- Rewrite `README.md` with updated project description, tech stack, and API docs
