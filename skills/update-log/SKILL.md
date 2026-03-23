---
name: update-log
description: Git 히스토리 기반 업데이트 로그 생성 및 CHANGELOG.md 릴리즈 관리. 변경 이력 정리, 팀 공유용 요약, 버전 범프, 릴리즈 노트 작성이 필요할 때 사용하세요.
---

# Update Log & Changelog

## Overview

LabFox 프로젝트의 Git 커밋 히스토리와 코드 diff를 분석하여 두 가지 출력을 생성합니다:

1. **업데이트 로그** — 팀 공유용 변경사항 요약 (화면 출력 또는 파일 저장)
2. **CHANGELOG.md** — 릴리즈 기록 관리 (버전 범프 시)

## When to Trigger

- 최근 변경사항을 정리하거나 팀에 공유할 때
- `dev` → `main` 머지 (릴리즈 플로우) 시
- 사용자가 changelog 또는 버전 범프를 요청할 때
- `dev`에 누적된 변경이 많을 때 **버전 범프를 선제적으로 제안**

---

## Part A — 업데이트 로그 (Ad-hoc Summary)

### Step 1 — 범위 결정

| 요청 유형 | 범위 |
|-----------|------|
| "최근 업데이트 정리해줘" | 최근 10개 커밋 |
| "이번 주 변경사항" | 지정 기간 필터링 |
| "v1.0 이후 변경사항" | 특정 태그/커밋 이후 |
| "전체 로그" | 전체 히스토리 |

### Step 2 — Git 히스토리 수집

```bash
# 기본: 최근 커밋 히스토리
git log --oneline --no-merges -20

# 기간 지정
git log --oneline --no-merges --since="2026-03-01" --until="2026-03-23"

# 상세 diff 확인 (필요 시)
git log --stat --no-merges -10
```

### Step 3 — 변경사항 분류

커밋 메시지의 type prefix와 실제 diff를 기반으로 분류합니다:

| 카테고리 | 커밋 타입 | 설명 |
|----------|----------|------|
| Added | `feat` | 새로운 기능 추가 |
| Fixed | `fix` | 버그 수정 |
| Changed | `refactor`, `perf`, `style` | 코드 개선, 성능 향상, 스타일 변경 |
| Removed | — | 삭제된 기능/파일 |
| Infrastructure | `chore`, `test`, `docs` | 설정, 테스트, 빌드, 문서 |

### Step 4 — 출력

```markdown
# LabFox Update Log

> Period: YYYY-MM-DD ~ YYYY-MM-DD
> Commits: N commits by M contributors

---

## Added
- **기능명**: 설명 (`commit-hash`)

## Changed
- **개선 내용**: 설명 (`commit-hash`)

## Fixed
- **수정 내용**: 설명 (`commit-hash`)

## Removed
- **삭제 내용**: 설명 (`commit-hash`)

## Pending Changes (uncommitted)
- `파일경로` — 변경 요약

---

### Files Changed Summary
- `src/App.tsx` — N changes
- `server/index.js` — N changes
```

### Step 5 — 출력 위치

| 옵션 | 설명 |
|------|------|
| 화면 출력 | 기본값. 대화창에 바로 표시 |
| 파일 저장 | `UPDATE_LOG.md`로 프로젝트 루트에 저장 |
| 기존 파일 추가 | 기존 `UPDATE_LOG.md` 상단에 새 항목 추가 |

---

## Part B — CHANGELOG.md (Release Log)

### CHANGELOG Format

```markdown
# Changelog

## [v0.2.0] - 2026-03-25

### Added
- Slide annotation panel with drag-and-drop support

### Changed
- Improve arXiv table extraction heuristics

### Fixed
- Correct chart rendering for single-row tables

### Removed
- Unused Vite boilerplate assets
```

### Section Categories

| Category | When to use |
|----------|-------------|
| **Added** | New features, new endpoints, new UI components |
| **Changed** | Modifications to existing functionality, refactors, style updates |
| **Fixed** | Bug fixes |
| **Removed** | Deleted features, removed files, deprecated code |
| **Security** | Vulnerability fixes |
| **Deprecated** | Features marked for future removal |

### Release Workflow

#### 1) Collect Changes

```bash
git log v<last>..dev --oneline --no-merges
```

Categorize each commit into Added/Changed/Fixed/Removed. Merge related commits into single entries.

#### 2) Suggest Version Bump

1. Analyze the changes:
   - Only fixes → **patch** bump
   - New features (backward compatible) → **minor** bump
   - Breaking changes → **major** bump
2. Present the suggestion to the user:
   ```
   dev has 5 new commits since v0.1.0:
   - 2 features (slide annotations, image upload)
   - 1 fix (table parsing)
   → Suggest: v0.2.0 (minor bump)
   Proceed?
   ```
3. **Wait for user confirmation** before proceeding.

#### 3) Update CHANGELOG.md

1. Read current `CHANGELOG.md`.
2. Insert new version section at the top (below the `# Changelog` heading).
3. Write categorized entries.
4. Commit: `docs: update changelog for v<version>`.

#### 4) Complete Release

Follow the release flow from `$git-manager`:
1. Merge `dev` into `main`.
2. Tag: `git tag v<version>`.
3. Push: `git push origin main --tags`.
4. Switch back: `git switch dev`.

---

## Rules

1. **한국어 우선**: 업데이트 로그 본문은 한국어로 작성 (커밋 메시지가 영어여도 한국어로 요약)
2. **CHANGELOG.md는 영어**: 릴리즈 로그는 영어, 명령형 문체 사용 ("Add", "Fix", "Remove")
3. **중복 제거**: 같은 파일/기능에 대한 연속 커밋은 하나로 통합
4. **영향도 표시**: 큰 변경(50줄+)은 업데이트 로그에서 강조 표시
5. **코드 링크 포함**: 주요 변경 파일 경로 포함
6. **빈 카테고리 생략**: 해당 항목이 없는 카테고리는 출력하지 않음
7. **최신 버전 상단**: CHANGELOG.md에서 최신 버전이 맨 위
8. **버전 범프 전 확인**: 자동 릴리즈 금지, 반드시 사용자 확인 후 진행

## Reference

- Current changelog: `CHANGELOG.md` (project root)
- Version tags: `git tag --list 'v*' --sort=-version:refname`
- Commit log since last tag: `git log <last-tag>..dev --oneline --no-merges`

## Examples

### 업데이트 로그

```
사용자: 업데이트 로그 정리해줘
→ 최근 10개 커밋 기반으로 카테고리별 로그 생성 (화면 출력)

사용자: 이번 주 변경사항 파일로 저장해줘
→ 기간 필터링 후 UPDATE_LOG.md로 저장

사용자: 커밋 안 한 것도 포함해서 정리해줘
→ git diff + git log 결합, Pending Changes 섹션 포함
```

### 릴리즈 로그

```
사용자: changelog 업데이트해줘
→ dev vs last tag 비교 → 버전 범프 제안 → 확인 후 CHANGELOG.md 업데이트

사용자: v0.2.0 릴리즈 해줘
→ CHANGELOG.md 업데이트 + 태그 + 머지 플로우
```
