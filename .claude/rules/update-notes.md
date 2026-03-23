---
description: Enforce update note logging after meaningful code changes
globs: ["src/**", "server/**", "package.json"]
---

# Update Notes Rule

After completing a meaningful code change (feature, fix, refactor, or breaking change), always record an entry in `UPDATES.md` at the project root using the `update-notes` skill.

## When to log

- A new feature or UI component is added
- A bug is fixed
- An API endpoint is added or modified
- Dependencies are added or removed
- A refactor changes file structure or public interfaces
- A breaking change is introduced

## When NOT to log

- Trivial formatting or whitespace-only changes
- Comments-only edits
- Changes to dev tooling config (eslint, tsconfig) that don't affect behavior
- Work-in-progress that hasn't been completed yet

## How to log

1. Use the `update-notes` skill workflow "Record an Update".
2. Prepend the entry to `UPDATES.md` (newest first).
3. Use today's date, imperative mood title, and explicit type tag.
4. List specific file-level changes as bullets.

## Reminder

If `UPDATES.md` does not exist, create it from `skills/update-notes/references/template.md` before adding the first entry.
