# Pull Request Checklist

Use this checklist before creating or merging a PR in the LabFox project.

## Before Creating PR

- [ ] Branch follows naming convention: `<type>/<short-slug>`
- [ ] All commits follow message format: `<type>: <summary>`
- [ ] `npm run lint` passes with no errors
- [ ] `npm run build` succeeds
- [ ] If API changed: `curl -s http://localhost:8787/api/health` returns OK
- [ ] No secrets, `.env` files, or `node_modules` in staged changes
- [ ] No unrelated changes mixed in

## PR Title and Description

- Title follows commit type convention: `feat: ...`, `fix: ...`, etc.
- Description includes:
  - What changed and why
  - How to test
  - Screenshots if UI changed

## Before Merging

- [ ] All CI checks pass
- [ ] At least one approval (if team review is required)
- [ ] Branch is up-to-date with `main`
- [ ] No merge conflicts
