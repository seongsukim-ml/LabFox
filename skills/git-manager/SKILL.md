---
name: git-manager
description: Enforce Git conventions and safely manage the LabFox repository. Use when checking repo state, creating/switching branches, staging and committing changes, rebasing or merging, resolving conflicts, preparing PR branches, enforcing commit/branch naming rules, or recovering from mistakes.
---

# Git Manager

## Overview

Apply a safety-first Git workflow with LabFox-specific conventions.
Favor inspection before mutation, non-destructive recovery before force operations, and explicit status reporting after every Git step.

## Quick Start

1. Confirm current repository state with `git status --short --branch`.
2. Inspect unstaged and staged diffs before edits with `git diff` and `git diff --staged`.
3. Create or switch to the correct working branch before committing.
4. Commit small, scoped changes with clear messages following the conventions below.
5. Re-check status and history after each mutation.

---

## Branching Strategy

### Branch Flow

```
main  ← stable releases only (tagged with version)
 └── dev  ← development integration branch
      ├── feature/slide-annotation
      ├── fix/arxiv-table-parse
      └── refactor/api-cleanup
```

### Long-lived Branches

| Branch | Purpose | Merge Target |
|--------|---------|--------------|
| `main` | Production-ready releases. Only merged from `dev` when a version is ready. Tagged with `v*`. | — |
| `dev` | Active development integration. All feature/fix branches merge here first. | `main` |

Rules:
- **Never commit directly to `main`**. All changes flow through `dev`.
- **Never commit directly to `dev`** for multi-commit work. Use a topic branch.
- Quick single-commit fixes (typos, config) may go directly on `dev`.

### Release Flow

1. Work on topic branches, merge into `dev`.
2. When `dev` is stable and ready for release:
   ```bash
   git switch main
   git merge dev
   git tag v<major>.<minor>.<patch>
   git push origin main --tags
   ```
3. Version tags follow **semver**: `v0.1.0`, `v0.2.0`, `v1.0.0`
   - **patch** (`v0.1.1`): bug fixes only
   - **minor** (`v0.2.0`): new features, backward compatible
   - **major** (`v1.0.0`): breaking changes

### Topic Branch Naming

| Purpose | Pattern | Example |
|---------|---------|---------|
| New feature | `feature/<short-slug>` | `feature/slide-annotation` |
| Bug fix | `fix/<short-slug>` | `fix/arxiv-table-parse` |
| Refactor | `refactor/<short-slug>` | `refactor/api-cleanup` |
| Docs only | `docs/<short-slug>` | `docs/readme-update` |
| Chore / CI | `chore/<short-slug>` | `chore/vite-upgrade` |
| Experiment | `experiment/<short-slug>` | `experiment/chart-animation` |

Rules:
- Use lowercase, hyphens only (no underscores, no camelCase).
- Keep slug under 4 words.
- Topic branches are created from `dev` and merged back into `dev`.

### Commit Message Format

```
<type>: <summary>
```

**Types:** `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `chore`, `perf`

Rules:
- Summary is imperative mood, lowercase start, no period at end.
- Keep the first line under 72 characters.
- Add a blank line + body for non-trivial changes.
- Reference related issue if one exists: `Closes #12`

Examples:
```
feat: add speaker notes panel to slide view
fix: correct arxiv table extraction for multi-row headers
refactor: extract chart generation into separate module
docs: update API endpoint documentation
chore: upgrade vite to v6
```

### What NOT to Commit

- `.env`, credentials, API keys, secrets
- `node_modules/`, `dist/`, build artifacts
- OS files: `.DS_Store`, `Thumbs.db`
- Large binaries (images > 1MB should use Git LFS or external hosting)

Check `.gitignore` before staging unfamiliar files.

---

## Safety Rules

- Never run destructive commands (`git reset --hard`, `git clean -fd`, forced pushes) unless explicitly requested.
- Never discard user changes you did not create.
- Prefer `git switch -c <branch>` over detached-head workflows.
- Prefer `git restore --staged <file>` and `git restore <file>` for targeted undo.
- Before merge/rebase/cherry-pick, run `git status` and ensure a clean working tree.
- After conflict resolution, report exactly which files were resolved.

---

## Core Workflows

### 1) Inspect and Explain

Use for: "What changed?", "Why is Git failing?", "Show me what is ready to commit."

1. Run `git status --short --branch`.
2. Run `git diff --stat` and `git diff`.
3. Run `git diff --staged`.
4. Summarize by file groups: unstaged, staged, untracked.
5. Recommend next safe action.

### 2) Branch and Commit

Use for: "Create a branch and commit this feature."

1. Ensure branch context with `git branch --show-current`.
2. Switch to `dev` first if not already on it: `git switch dev`.
3. Create topic branch from `dev`: `git switch -c <type>/<slug>`.
4. Stage only intended files with `git add <paths>` — avoid `git add .` or `git add -A`.
5. Validate staged content with `git diff --staged`.
6. Commit with a conventioned message.
7. Confirm with `git log --oneline -n 5`.

### 3) Sync and Integrate

Use for: "Rebase on dev", "Merge feature branch", "Pull latest changes."

1. Confirm clean working tree.
2. Fetch latest refs with `git fetch --all --prune`.
3. Execute one integration strategy:
   - Rebase: `git rebase origin/dev` (preferred for topic branches)
   - Merge: `git merge origin/dev` (for shared/long-lived branches)
   - Cherry-pick: `git cherry-pick <sha>`
4. If conflicts occur, resolve file-by-file, stage resolutions, continue operation.
5. Verify with `git status` and `git log --oneline --graph -n 12`.

### 4) Prepare Pull Request

Use for: "Push this branch and prepare a PR."

1. Ensure all changes are committed.
2. Run validation: `npm run lint && npm run build`.
3. If API changed: `curl -s http://localhost:8787/api/health`.
4. Push branch: `git push -u origin <branch>`.
5. Create PR targeting `dev` with `gh pr create --base dev` — title follows commit type convention.

### 5) Release to Main

Use for: "Cut a release", "Merge dev into main."

1. Ensure `dev` is clean and all tests pass.
2. Switch to main: `git switch main`.
3. Merge dev: `git merge dev`.
4. Tag the release: `git tag v<major>.<minor>.<patch>`.
5. Push: `git push origin main --tags`.
6. Switch back to dev: `git switch dev`.

### 6) Recover Safely

Use for: "Undo the last commit", "I staged wrong files", "Recover previous state."

1. Prefer reversible options first:
   - Unstage: `git restore --staged <file>`
   - Discard unstaged file edits: `git restore <file>`
   - Undo last commit but keep changes: `git reset --soft HEAD~1`
2. Use reflog-guided recovery when history changed:
   - Inspect: `git reflog -n 20`
   - Recover: `git reset --hard <reflog-commit>` — only with explicit user approval.
3. Explain impact before any history rewrite.

---

## Communication Contract

When performing Git operations, always report:

1. Current branch and cleanliness before changes.
2. Commands executed (or logical step summary).
3. Resulting branch/status after changes.
4. Remaining risks or required user decisions.

## Reference

Load [references/command-recipes.md](references/command-recipes.md) for concrete command patterns.
Load [references/pr-checklist.md](references/pr-checklist.md) for pull request preparation steps.
