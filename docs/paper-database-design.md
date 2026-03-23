# Paper Database Design Report

## 1. Problem Statement

현재 LabFox에서 논문 데이터는 **슬라이드 내부에 `arxivChart`로 임베딩**되어 있습니다.

```
Project JSON → slides[] → slide.arxivChart → { arxivId, paperTitle, bars, ... }
```

이 방식의 한계:

| 문제 | 영향 |
|------|------|
| 논문이 슬라이드에 종속됨 | 같은 논문을 다른 프레젠테이션에서 재사용 불가 |
| 중복 저장 | 동일 논문이 10개 슬라이드에 나오면 10번 저장 |
| 메타데이터 부족 | 저자, 초록, 발행일, DOI 없음 |
| 검색 불가 | 전체 논문을 검색/필터/정렬할 수 없음 |
| 히스토리 없음 | 언제 추가했는지, 얼마나 참조되는지 추적 불가 |

---

## 2. Design Goals

1. **논문을 독립 엔티티로 관리** — 슬라이드와 분리된 논문 데이터베이스
2. **중복 방지** — 같은 arxivId는 한 번만 저장, 슬라이드에서는 참조만
3. **풍부한 메타데이터** — 저자, 초록, 키워드, 발행일 자동 수집
4. **검색 & 필터** — 제목, 저자, 태그로 논문 검색
5. **크로스 프로젝트 참조** — 어떤 프로젝트/슬라이드가 이 논문을 사용하는지 추적
6. **점진적 확장** — JSON 파일 → SQLite → 필요시 PostgreSQL

---

## 3. Data Model

### Paper (논문)

```typescript
type Paper = {
  id: string                     // arxivId를 primary key로 사용 (e.g. "1706.03762")

  // --- arXiv 메타데이터 (자동 수집) ---
  title: string                  // "Attention Is All You Need"
  authors: string[]              // ["Ashish Vaswani", "Noam Shazeer", ...]
  abstract: string               // 논문 초록
  publishedDate: string          // "2017-06-12"
  updatedDate: string            // arXiv 최신 버전 날짜
  categories: string[]           // ["cs.CL", "cs.LG"]
  doi: string | null             // DOI if available
  pdfUrl: string                 // "https://arxiv.org/pdf/1706.03762"

  // --- 추출 결과 (캐시) ---
  extraction: {
    sourceUrl: string            // ar5iv URL
    mainTable: {
      caption: string
      rows: string[][]           // 전체 테이블 데이터
    } | null
    chartData: {
      bars: { label: string; value: number }[]
      inferredColumns: { label: string; value: string }
    } | null
    extractedAt: string          // 추출 시점
    quality: 'good' | 'partial' | 'failed'
  }

  // --- 사용자 입력 ---
  tags: string[]                 // ["transformer", "attention", "NLP"]
  notes: string                  // 개인 메모
  rating: number | null          // 1-5 별점 (선택)
  readStatus: 'unread' | 'reading' | 'read'

  // --- 추적 ---
  references: {                  // 이 논문을 사용하는 곳
    projectId: string
    slideId: string
  }[]

  createdAt: string              // 처음 DB에 추가된 시점
  updatedAt: string
}
```

### Slide 참조 방식 변경

```typescript
// Before (현재)
type Slide = {
  arxivChart: ArxivChart | null    // 데이터 직접 포함
}

// After (제안)
type Slide = {
  paperIds: string[]               // Paper.id 참조만
  arxivChart: ArxivChart | null    // 하위 호환용 (deprecated, 기존 데이터용)
}
```

---

## 4. Storage Architecture

### Phase 1: JSON 파일 (현재 스택 유지)

```
data/
├── projects/
│   └── {projectId}.json
├── papers/                        ← NEW
│   ├── _index.json                ← 전체 논문 인덱스 (id, title, tags)
│   └── {arxivId}.json             ← 개별 논문 상세 데이터
└── media/
    └── {projectId}/
```

**`_index.json` 구조:**
```json
[
  {
    "id": "1706.03762",
    "title": "Attention Is All You Need",
    "authors": ["Ashish Vaswani", ...],
    "tags": ["transformer"],
    "readStatus": "read",
    "createdAt": "2026-03-23T..."
  }
]
```

**`{arxivId}.json` 구조:** 위의 Paper 타입 전체.

이유: 인덱스는 목록/검색에, 개별 파일은 상세 조회에 사용. 전체를 한 파일에 넣으면 논문이 많아질수록 읽기/쓰기 느려짐.

### Phase 2: SQLite (100+ 논문 시)

```sql
CREATE TABLE papers (
  id          TEXT PRIMARY KEY,      -- arxivId
  title       TEXT NOT NULL,
  authors     TEXT,                  -- JSON array
  abstract    TEXT,
  published   TEXT,
  categories  TEXT,                  -- JSON array
  doi         TEXT,
  tags        TEXT,                  -- JSON array
  notes       TEXT,
  rating      INTEGER,
  read_status TEXT DEFAULT 'unread',
  extraction  TEXT,                  -- JSON blob
  created_at  TEXT,
  updated_at  TEXT
);

CREATE TABLE paper_refs (
  paper_id    TEXT REFERENCES papers(id),
  project_id  TEXT NOT NULL,
  slide_id    TEXT NOT NULL,
  PRIMARY KEY (paper_id, project_id, slide_id)
);

CREATE INDEX idx_papers_title ON papers(title);
CREATE INDEX idx_paper_refs_project ON paper_refs(project_id);
```

SQLite 전환 시점: `_index.json`이 50KB 이상이거나, 검색 성능이 문제될 때.

---

## 5. API Design

### Paper CRUD

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/papers` | 논문 목록 (검색/필터/정렬) |
| `GET` | `/api/papers/:id` | 논문 상세 |
| `POST` | `/api/papers` | 논문 추가 (URL or ID → 자동 메타데이터 수집) |
| `PUT` | `/api/papers/:id` | 논문 수정 (태그, 노트, 별점 등) |
| `DELETE` | `/api/papers/:id` | 논문 삭제 |
| `POST` | `/api/papers/:id/extract` | 테이블 재추출 |
| `GET` | `/api/papers/:id/refs` | 이 논문을 참조하는 프로젝트/슬라이드 목록 |

### Query Parameters (GET /api/papers)

```
GET /api/papers?q=attention&tag=transformer&status=read&sort=createdAt&order=desc&limit=20&offset=0
```

| Param | Type | Description |
|-------|------|-------------|
| `q` | string | 제목/저자 검색 |
| `tag` | string | 태그 필터 (복수 가능: `tag=a&tag=b`) |
| `status` | string | readStatus 필터 |
| `category` | string | arXiv 카테고리 필터 |
| `sort` | string | 정렬 기준 (createdAt, title, publishedDate) |
| `order` | string | asc / desc |
| `limit` | number | 페이지 크기 (default 50) |
| `offset` | number | 페이지 오프셋 |

### Slide ↔ Paper 연동 변경

```
POST /api/projects/:id/slides/:slideId/arxiv
```

기존 동작 + 추가:
1. arxivId로 `data/papers/`에서 기존 논문 검색
2. 없으면 → 새 Paper 생성 (메타데이터 자동 수집)
3. 있으면 → 캐시된 데이터 사용 (추출 재실행 안 함)
4. `slide.paperIds`에 참조 추가
5. `paper.references`에 역참조 추가

---

## 6. arXiv 메타데이터 수집 확장

현재 `fetchArxivTitle()`은 title만 가져옵니다. 이를 확장합니다.

### arXiv Atom API 응답에서 추출 가능한 필드

```xml
<entry>
  <id>http://arxiv.org/abs/1706.03762v7</id>
  <title>Attention Is All You Need</title>
  <published>2017-06-12T17:57:34Z</published>
  <updated>2023-08-02T01:36:47Z</updated>
  <summary>The dominant sequence transduction models...</summary>
  <author><name>Ashish Vaswani</name></author>
  <author><name>Noam Shazeer</name></author>
  ...
  <arxiv:doi>10.48550/arXiv.1706.03762</arxiv:doi>
  <category term="cs.CL"/>
  <category term="cs.LG"/>
</entry>
```

### 확장된 수집 함수

```javascript
async function fetchArxivMetadata(arxivId) {
  const url = `https://export.arxiv.org/api/query?id_list=${arxivId}`
  const res = await fetch(url, { headers: { 'user-agent': 'LabFox/0.1' } })
  if (!res.ok) return null

  const xml = await res.text()
  const $ = load(xml, { xmlMode: true })
  const entry = $('entry').first()
  if (!entry.length) return null

  return {
    title:         entry.find('title').first().text().trim(),
    authors:       entry.find('author name').map((_, el) => $(el).text().trim()).get(),
    abstract:      entry.find('summary').first().text().trim(),
    publishedDate: entry.find('published').first().text().trim(),
    updatedDate:   entry.find('updated').first().text().trim(),
    categories:    entry.find('category').map((_, el) => $(el).attr('term')).get(),
    doi:           entry.find('arxiv\\:doi').text().trim() || null,
    pdfUrl:        `https://arxiv.org/pdf/${arxivId}`,
  }
}
```

Cheerio는 이미 의존성에 포함되어 있으므로 XML 파싱도 가능합니다.

---

## 7. Frontend: Paper Library UI

### 사이드바에 "Papers" 추가

```
Navigation
  🏠 Dashboard
  📅 Meetings
  📁 Projects
  📄 Papers        ← NEW

Tools
  📊 arXiv Charts
  🖼️ Media
```

### Paper Library 뷰

```
┌─────────────────────────────────────────────────────────┐
│  📄 Paper Library                          [+ Add Paper]│
├─────────────────────────────────────────────────────────┤
│  🔍 Search papers...   [All] [Reading] [Read] [Unread]  │
├──────┬──────────────────────────────────────────────────┤
│ Tags │  Paper Cards (grid or list)                      │
│      │                                                  │
│ #NLP │  ┌────────────────────────────────────────────┐  │
│ #CV  │  │ Attention Is All You Need                  │  │
│ #RL  │  │ Vaswani et al. · 2017 · cs.CL             │  │
│      │  │ ★★★★★  #transformer #attention             │  │
│ ──── │  │ Used in: 3 slides across 2 projects        │  │
│ Read │  └────────────────────────────────────────────┘  │
│ ████ │                                                  │
│ Unread│  ┌────────────────────────────────────────────┐  │
│ ██   │  │ BERT: Pre-training of Deep...              │  │
│      │  │ Devlin et al. · 2018 · cs.CL               │  │
│      │  │ ★★★★☆  #pretrain #NLP                      │  │
│      │  │ Used in: 1 slide                            │  │
│      │  └────────────────────────────────────────────┘  │
└──────┴──────────────────────────────────────────────────┘
```

### Paper Detail 뷰

```
┌─────────────────────────────────────────────────────────┐
│  ← Back to Library                                      │
│                                                         │
│  Attention Is All You Need                              │
│  Vaswani, Shazeer, Parmar, ... · Jun 2017               │
│  cs.CL, cs.LG · arXiv:1706.03762 · DOI:10.48550/...    │
│  ★★★★★  Status: Read  [Edit Tags] [Re-extract Table]    │
│                                                         │
├─────────────────────┬───────────────────────────────────┤
│  Abstract           │  Extracted Chart                   │
│                     │  ┌───────────────────────────┐     │
│  The dominant       │  │ ████████████████ 28.4 Big │     │
│  sequence trans-    │  │ ███████████████  27.3 Base│     │
│  duction models ... │  │ ...                       │     │
│                     │  └───────────────────────────┘     │
├─────────────────────┴───────────────────────────────────┤
│  My Notes                                               │
│  (editable textarea)                                    │
├─────────────────────────────────────────────────────────┤
│  Referenced In                                          │
│  📅 Lab Meeting 03/20 → Slide 3                         │
│  📁 Transformer Survey → Slide 1, Slide 5               │
└─────────────────────────────────────────────────────────┘
```

### Slide Editor에서 논문 선택

arXiv URL 직접 입력 대신 라이브러리에서 선택:

```
[📄 Insert Paper]  →  Modal: "Select from library or enter arXiv URL"
                       ┌─────────────────────────────┐
                       │ 🔍 Search your papers...     │
                       │                              │
                       │ Attention Is All You Need    │
                       │ BERT: Pre-training of...     │
                       │ GPT-4 Technical Report       │
                       │                              │
                       │ ──── or ────                  │
                       │ Enter arXiv URL:              │
                       │ [________________________]    │
                       │          [Cancel] [Insert]    │
                       └─────────────────────────────┘
```

---

## 8. Migration Strategy

기존 데이터를 깨뜨리지 않고 점진적으로 전환합니다.

### Step 1: Paper 저장소 추가 (기존 호환 유지)
- `data/papers/` 디렉토리 생성
- `fetchArxivMetadata()` 확장
- `POST /api/papers` 엔드포인트 추가
- 기존 `slide.arxivChart`는 그대로 유지

### Step 2: 슬라이드 arXiv 삽입 시 자동 Paper 생성
- `POST /api/projects/:id/slides/:slideId/arxiv` 수정
- Paper DB에 먼저 저장 → 슬라이드에 참조 추가
- 이미 존재하는 논문이면 캐시 사용

### Step 3: Paper Library UI 추가
- 사이드바에 Papers 메뉴
- Paper 목록/상세/편집 뷰
- 태그/검색/필터

### Step 4: Slide에서 Paper 선택 UI
- arXiv URL 직접 입력 → "라이브러리에서 선택 or 새로 추가" 모달
- `slide.paperIds` 필드 추가

### Step 5: (선택) 기존 데이터 마이그레이션
- 기존 프로젝트의 `slide.arxivChart`에서 Paper 자동 생성
- 일회성 마이그레이션 스크립트

---

## 9. Implementation Effort

| Phase | 작업 | 예상 복잡도 |
|-------|------|------------|
| Step 1 | Paper 저장소 + 메타데이터 수집 + CRUD API | Medium |
| Step 2 | 슬라이드-논문 연동 변경 | Small |
| Step 3 | Paper Library UI (목록/상세/검색) | Large |
| Step 4 | Slide ↔ Paper 선택 모달 | Medium |
| Step 5 | 마이그레이션 스크립트 | Small |

### Dependencies
- **추가 패키지 불필요** (Phase 1) — Cheerio로 XML 파싱 가능
- **SQLite 전환 시** — `better-sqlite3` 추가 (Phase 2, 선택)

---

## 10. Summary

```
                    현재                          제안
                    ────                          ────

    Project ──→ Slides ──→ arxivChart       Project ──→ Slides ──→ paperIds[]
                   (데이터 임베딩)                                    │
                                                                     ▼
                                              Paper Library ← data/papers/
                                              (독립 엔티티)     {arxivId}.json
                                                │
                                                ├── 메타데이터 (title, authors, abstract, ...)
                                                ├── 추출 결과 (table, chart data)
                                                ├── 사용자 입력 (tags, notes, rating)
                                                └── 참조 추적 (어떤 슬라이드에서 사용?)
```

핵심: **논문을 1급 시민(first-class citizen)으로 승격**하여, 슬라이드에 종속되지 않는 독립적인 연구 자료 관리 시스템을 구축합니다.
