# Git Upload — Validate, Commit & Push

You are performing a guided git upload workflow. Follow each step in order. Stop immediately if any step fails.

## Step 1 — Inspect

```bash
git status --short --branch
git diff --stat
```

Report: branch name, changed files count, untracked files.
If no changes exist, say so and stop.

## Step 2 — Validate

```bash
npm run lint
npm run build
```

If either fails, show the errors and stop. Do not commit broken code.

## Step 3 — Stage

Stage only the relevant files. Never use `git add -A` or `git add .`.
Skip any files that look like secrets (.env, credentials, tokens).

```bash
git add <specific-files>
git diff --staged --stat
```

Show the user what will be committed and ask for confirmation.

## Step 4 — Commit

Write a commit message following the convention: `type: short summary`
Types: feat, fix, chore, refactor, docs, style, test

```bash
git commit -m "type: summary"
```

## Step 5 — Push

If on `main`, warn the user and suggest creating a feature branch instead.

```bash
git push -u origin $(git branch --show-current)
```

If rejected (non-fast-forward), stop and ask the user whether to rebase or force-push.

## Step 6 — Report

After success, report:
- Branch and commit SHA
- Files changed count
- Repository link: https://github.com/seongsukim-ml/LabFox
