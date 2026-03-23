# Git Management Strategy — LabFox

## Repository

- **Remote:** `https://github.com/seongsukim-ml/LabFox`
- **Default branch:** `main`
- **Hosting:** GitHub

---

## Branch Strategy

### Branch Types

| Prefix       | Purpose                        | Example                        |
| ------------ | ------------------------------ | ------------------------------ |
| `main`       | Production-ready code          | —                              |
| `feat/`      | New features                   | `feat/slide-annotations`       |
| `fix/`       | Bug fixes                      | `fix/arxiv-table-parse`        |
| `chore/`     | Tooling, deps, CI              | `chore/update-vite`            |
| `refactor/`  | Code restructuring             | `refactor/split-app-component` |
| `docs/`      | Documentation only             | `docs/api-readme`              |
| `claude/`    | Claude Code worktree branches  | `claude/quizzical-beaver`      |

### Rules

1. **Never commit directly to `main`** — always use a feature branch.
2. Keep branches short-lived: create -> work -> push -> merge -> delete.
3. One logical change per branch. Don't mix unrelated work.
4. Claude worktree branches (`claude/*`) are temporary and should be merged or deleted after use.

---

## Commit Convention

```
type: short imperative summary
```

### Types

| Type       | When to use                                  |
| ---------- | -------------------------------------------- |
| `feat`     | New user-facing feature                      |
| `fix`      | Bug fix                                      |
| `chore`    | Build, deps, config, CI changes              |
| `refactor` | Code change that doesn't add/fix features    |
| `docs`     | Documentation only                           |
| `style`    | Formatting, whitespace (no logic change)     |
| `test`     | Adding or updating tests                     |

### Examples

```
feat: add slide annotation panel
fix: handle missing ar5iv table gracefully
chore: upgrade React to 19.2
refactor: extract arxiv parser into separate module
docs: update API endpoint docs in CLAUDE.md
```

### Rules

- Use imperative mood: "add" not "added" or "adds"
- Keep summary under 72 characters
- No period at the end
- Body (optional) separated by blank line for context

---

## Workflow: Feature Development

```
1. git switch main
2. git pull origin main
3. git switch -c feat/my-feature
4. ... make changes ...
5. npm run lint && npm run build     # validate
6. git add <specific-files>
7. git commit -m "feat: description"
8. git push -u origin feat/my-feature
9. Create PR on GitHub (main <- feat/my-feature)
10. After merge, delete feature branch
```

---

## Pre-Push Checklist

Before every push, verify:

```bash
npm run lint          # no lint errors
npm run build         # TypeScript compiles + Vite bundles
```

If API was changed:

```bash
npm run dev           # start servers
curl -s http://localhost:8787/api/health
```

---

## Merge Strategy

- **Preferred:** Squash merge for feature branches (clean history on main)
- **Alternative:** Regular merge for larger multi-commit branches where history matters
- **Rebase:** Use for syncing feature branch with main before merging

```bash
# Sync feature branch with latest main
git switch feat/my-feature
git fetch origin
git rebase origin/main
# Resolve conflicts if any, then:
git push --force-with-lease
```

---

## Claude Worktree Workflow

Claude Code creates isolated worktrees under `.claude/worktrees/`.

```
Main repo: /path/to/LabFox/
Worktree:  /path/to/LabFox/.claude/worktrees/<name>/
Branch:    claude/<name>
```

### Merging worktree work back to main

```bash
# From main repo
git switch main
git merge claude/<worktree-name>
# Or cherry-pick specific commits
git cherry-pick <sha>
```

### Cleanup

```bash
git worktree remove .claude/worktrees/<name>
git branch -d claude/<name>
```

---

## Protected Patterns

These files should be changed carefully:

| File              | Risk        | Notes                          |
| ----------------- | ----------- | ------------------------------ |
| `package.json`    | Medium      | Affects all deps and scripts   |
| `server/index.js` | High        | Single API entry point         |
| `vite.config.ts`  | Medium      | Build + dev proxy config       |
| `CLAUDE.md`       | Low         | AI assistant instructions      |
| `.gitignore`      | Low         | Could expose secrets if wrong  |

---

## Recovery Playbook

| Situation                     | Command                                    |
| ----------------------------- | ------------------------------------------ |
| Undo last commit (keep files) | `git reset --soft HEAD~1`                  |
| Discard unstaged changes      | `git restore <file>`                       |
| Unstage a file                | `git restore --staged <file>`              |
| Find lost commit              | `git reflog -n 20`                         |
| Abort a bad merge             | `git merge --abort`                        |
| Abort a bad rebase            | `git rebase --abort`                       |
| Force push safely             | `git push --force-with-lease` (never `--force`) |
