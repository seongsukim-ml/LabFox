---
name: git-manager
description: Safely manage Git repositories end-to-end. Use when tasks involve checking repo state, creating/switching branches, staging and committing changes, rewriting local history, rebasing or merging branches, resolving conflicts, preparing pull-request branches, or recovering from mistakes without destructive commands.
---

# Git Manager

## Overview

Apply a safety-first Git workflow.
Favor inspection before mutation, non-destructive recovery before force operations, and explicit status reporting after every Git step.

## Quick Start

1. Confirm current repository state with `git status --short --branch`.
2. Inspect unstaged and staged diffs before edits with `git diff` and `git diff --staged`.
3. Create or switch to the correct working branch before committing.
4. Commit small, scoped changes with clear messages.
5. Re-check status and history after each mutation.

## Safety Rules

- Never run destructive commands (`git reset --hard`, `git clean -fd`, forced pushes) unless explicitly requested.
- Never discard user changes you did not create.
- Prefer `git switch -c <branch>` over detached-head workflows.
- Prefer `git restore --staged <file>` and `git restore <file>` for targeted undo.
- Before merge/rebase/cherry-pick, run `git status` and ensure a clean working tree.
- After conflict resolution, report exactly which files were resolved.

## Core Workflows

### 1) Inspect and Explain

Use for requests like: "What changed?", "Why is Git failing?", "Show me what is ready to commit."

1. Run `git status --short --branch`.
2. Run `git diff --stat` and `git diff`.
3. Run `git diff --staged`.
4. Summarize by file groups: unstaged, staged, untracked.
5. Recommend next safe action.

### 2) Branch and Commit

Use for requests like: "Create a branch and commit this feature."

1. Ensure branch context with `git branch --show-current`.
2. Create/switch branch with `git switch -c <branch>` or `git switch <branch>`.
3. Stage only intended files with `git add <paths>`.
4. Validate staged content with `git diff --staged`.
5. Commit with a scoped message (`type: summary` style when possible).
6. Confirm with `git log --oneline -n 5`.

### 3) Sync and Integrate

Use for requests like: "Rebase on main", "Merge feature branch", "Apply commit from another branch."

1. Confirm clean working tree.
2. Fetch latest refs with `git fetch --all --prune`.
3. Execute one integration strategy:
   - Rebase: `git rebase origin/main`
   - Merge: `git merge origin/main`
   - Cherry-pick: `git cherry-pick <sha>`
4. If conflicts occur, resolve file-by-file, stage resolutions, continue operation.
5. Verify with `git status` and `git log --oneline --graph -n 12`.

### 4) Recover Safely

Use for requests like: "Undo the last commit", "I staged the wrong files", "Recover previous state."

1. Prefer reversible options first:
   - Unstage: `git restore --staged <file>`
   - Discard unstaged file edits: `git restore <file>`
   - Undo last commit but keep changes: `git reset --soft HEAD~1`
2. Use reflog-guided recovery when history changed:
   - Inspect: `git reflog -n 20`
   - Recover: `git reset --hard <reflog-commit>` only with explicit approval.
3. Explain impact before any history rewrite.

## Communication Contract

When performing Git operations, always report:

1. Current branch and cleanliness before changes.
2. Commands executed (or logical step summary).
3. Resulting branch/status after changes.
4. Remaining risks or required user decisions.

## Reference

Load [references/command-recipes.md](references/command-recipes.md) for concrete command patterns and quick command maps.
