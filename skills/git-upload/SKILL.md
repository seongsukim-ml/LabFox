---
name: git-upload
description: Validate, commit, and push changes to GitHub. Use when the user says "올려줘", "push", "commit and push", "git에 올려", or wants to ship current changes to the remote repository.
---

# Git Upload

## Overview

A guided workflow to validate, commit, and push local changes to `origin`.
Every step inspects before mutating. The workflow stops early if validation fails.

## Workflow

### Step 1 — Inspect Current State

```bash
git status --short --branch
git diff --stat
```

Report: current branch, number of changed/untracked files, and whether the tree is clean.
If no changes exist, stop and inform the user.

### Step 2 — Run Validation

```bash
npm run lint
npm run build
```

If either command fails, **stop** and report errors. Do not commit broken code.
If API behavior was changed, also run:

```bash
curl -s http://localhost:8787/api/health
```

### Step 3 — Stage Changes

Review the diff and stage files intentionally:

```bash
git add <specific-files>
```

**Rules:**
- Stage only files related to the current task.
- Never blindly `git add -A` or `git add .`.
- Skip files that look like secrets (`.env`, credentials).
- Show `git diff --staged --stat` to the user for confirmation.

### Step 4 — Commit

Write a scoped commit message following the convention:

```
type: short summary
```

**Types:** `feat`, `fix`, `chore`, `refactor`, `docs`, `style`, `test`

```bash
git commit -m "type: summary"
```

Confirm with `git log --oneline -3`.

### Step 5 — Push

```bash
git push -u origin <current-branch>
```

If the branch has no upstream, set it with `-u`.
If the push is rejected (non-fast-forward), **stop** and ask the user how to proceed (rebase vs force).

### Step 6 — Report

After push, report:
1. Branch name and remote URL
2. Commit SHA and message
3. Number of files changed
4. Link to the repository: `https://github.com/seongsukim-ml/LabFox`

## Safety Rules

- Never force-push without explicit user approval.
- Never commit files containing secrets or credentials.
- Always validate (lint + build) before committing.
- If on `main` branch, warn the user and suggest creating a feature branch first.
- If there are uncommitted changes that would be lost, stop and warn.

## Quick Reference

```bash
# Full flow in commands
git status --short --branch
npm run lint && npm run build
git add <files>
git diff --staged --stat
git commit -m "feat: description"
git push -u origin $(git branch --show-current)
```
