# Update Log Format Reference

## Commit Type → Category Mapping

| Commit Prefix | Category | Icon |
|--------------|----------|------|
| `feat:` | New Features | |
| `fix:` | Bug Fixes | |
| `refactor:` | Improvements | |
| `perf:` | Improvements | |
| `style:` | UI/Style Changes | |
| `docs:` | Documentation | |
| `chore:` | Infrastructure | |
| `test:` | Infrastructure | |

## Change Impact Levels

- **Major** (50+ lines changed): 핵심 기능 변경, 새 모듈 추가
- **Medium** (10-49 lines changed): 기능 수정, 리팩토링
- **Minor** (1-9 lines changed): 설정 변경, 오타 수정

## Grouping Rules

1. 같은 파일에 대한 연속 커밋 → 하나의 항목으로 통합
2. 같은 기능에 대한 feat + fix → feat 항목에 통합 (수정 포함 표기)
3. revert 커밋 → 원본 커밋과 함께 표시 (취소됨 표기)

## Pending Changes Section

커밋되지 않은 변경사항 포함 시:

```markdown
## Pending Changes (uncommitted)
- `파일경로` — 변경 요약
```

## Date Formatting

- 날짜: `YYYY-MM-DD` (ISO 8601)
- 기간: `YYYY-MM-DD ~ YYYY-MM-DD`
- 시간 포함 시: `YYYY-MM-DD HH:mm`
