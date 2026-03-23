---
name: update-notes
description: Manage project update notes (changelog). Use when recording new changes, listing past updates, generating release summaries, or reviewing what changed between versions. Covers feature additions, bug fixes, refactors, and breaking changes.
---

# Update Notes

## Overview

Maintain a structured, append-only update log in `UPDATES.md` at the project root.
Each entry records what changed, when, and why — making it easy for any team member to understand project evolution at a glance.

## File Location

All update notes live in `UPDATES.md` at the project root.
If the file does not exist, create it with the standard header from `references/template.md`.

## Entry Format

Every entry follows this structure:

```markdown
## [YYYY-MM-DD] Short title

**Type:** feature | fix | refactor | docs | chore | breaking

Summary of what changed and why (1-3 sentences).

### Changes
- Bullet list of specific changes
- One bullet per logical change
- Reference file paths when helpful
```

## Core Workflows

### 1) Record an Update

Use after completing a feature, fix, or other notable change.

1. Read `UPDATES.md` (or create from template if missing).
2. Determine the entry type (`feature`, `fix`, `refactor`, `docs`, `chore`, `breaking`).
3. Prepend the new entry at the top of the entries list (newest first).
4. Use today's date in `YYYY-MM-DD` format.
5. Write a clear title (imperative mood: "Add workspace folders", not "Added workspace folders").
6. List specific changes as bullets.
7. Save the file.

### 2) List Recent Updates

Use when asked "What changed recently?" or "Show me the changelog."

1. Read `UPDATES.md`.
2. Summarize the most recent 5-10 entries.
3. Group by type if there are many entries.

### 3) Generate Release Summary

Use when preparing a release or version bump.

1. Read all entries since the last release marker (or all entries if no marker).
2. Group changes by type: breaking > feature > fix > refactor > docs > chore.
3. Output a concise release summary suitable for a PR description or release tag.

### 4) Review Changes Between Dates

Use when asked "What changed between X and Y?"

1. Read `UPDATES.md`.
2. Filter entries by date range.
3. Summarize grouped by type.

## Rules

- Entries are always prepended (newest first).
- Never delete or modify past entries unless correcting a factual error.
- One entry per logical change set — don't combine unrelated changes.
- Use imperative mood in titles ("Add", "Fix", "Remove", not "Added", "Fixed", "Removed").
- Always include the date.
- Reference the entry type explicitly.

## Reference

- Template: [references/template.md](references/template.md)
