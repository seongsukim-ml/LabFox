# Orient — LabFox Project Briefing

You are orienting a developer (or yourself) on the LabFox project.
Read CLAUDE.md, README.md, and docs/GIT_STRATEGY.md, then produce a concise briefing covering:

## 1. What is LabFox?

Summarize the project purpose, target users, and core principle in 2-3 sentences.

## 2. Current Architecture

Show the tech stack, key file paths, and how frontend/backend connect.
Keep it to a quick mental map, not an exhaustive listing.

## 3. What's Been Built

Read `git log --oneline -20` and scan `src/App.tsx` + `server/index.js` to summarize what's already implemented.

## 4. What Needs to Be Done

Check for:
- TODOs/FIXMEs in the codebase (`grep -r "TODO\|FIXME\|HACK\|XXX" src/ server/`)
- Limitations listed in README.md
- Missing features implied by CLAUDE.md vs actual code
- Any open issues on the repo if accessible

Present as a prioritized list.

## 5. How to Contribute

Summarize the git workflow (branch naming, commit convention, pre-push checks) from docs/GIT_STRATEGY.md.
Include the commands to get started:

```bash
npm install
npm run dev
```

## Output Format

Keep the entire briefing under 60 lines. Use tables and bullet points, not paragraphs.
Write in the same language the user used in their last message (Korean if Korean, English if English).
