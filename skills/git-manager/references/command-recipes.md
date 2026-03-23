# Git Command Recipes

Use this file as a quick command map while applying `$git-manager`.

## State Inspection

```bash
git status --short --branch
git diff --stat
git diff
git diff --staged
git log --oneline --graph -n 12
```

## Branching

```bash
git branch --show-current
git switch -c feature/my-change
git switch main
git branch -vv
```

## Staging and Commit

```bash
git add path/to/file
git add -p
git restore --staged path/to/file
git commit -m "feat: add slide annotation panel"
```

## Integrating Upstream

```bash
git fetch --all --prune
git rebase origin/main
git merge origin/main
git cherry-pick <commit-sha>
```

## Conflict Resolution Sequence

```bash
git status
# edit conflict markers in files
git add <resolved-files>
git rebase --continue   # or git merge --continue
```

## Safe Undo

```bash
git restore path/to/file           # undo unstaged edits in one file
git reset --soft HEAD~1            # undo commit, keep staged changes
git revert <commit-sha>            # inverse commit without rewriting history
git reflog -n 20                   # inspect previous HEAD movements
```

## Remote Operations

```bash
git remote -v
git push -u origin feature/my-change
git pull --rebase
```

## Pre-PR Checklist

```bash
git status --short --branch
git log --oneline --decorate -n 10
git diff origin/main...HEAD --stat
git diff origin/main...HEAD
```
