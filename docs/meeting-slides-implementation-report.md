# Meeting Slides Implementation Report

## 1. Current State Analysis

### What Exists
| Component | Status | Details |
|-----------|--------|---------|
| Project CRUD | **Done** | Create/read/update/delete projects with JSON file storage |
| Dashboard UI | **Done** | Card grid, meeting/project 구분, 통계 표시 |
| `slides: unknown[]` | **Stub** | 타입 정의만 존재, 실제 데이터 구조 없음 |
| Detail View | **Stub** | 빈 placeholder만 표시 ("ready for content") |
| arXiv Extraction | **Done** | 테이블 추출 + 바 차트 데이터 생성 완료 |
| File System API | **Done** | 디렉토리 목록, 파일 읽기/쓰기 |
| Design System | **Done** | 컬러 토큰, 글래스모피즘, 반응형 레이아웃 |

### What's Missing
- Slide 데이터 모델 (타입 정의)
- Slide CRUD API 엔드포인트
- Slide 에디터 UI (HTML 편집)
- Slide 라이브 프리뷰
- Slide 네비게이션 (이전/다음, 썸네일)
- Speaker Notes 패널
- 이미지/GIF 업로드
- arXiv 차트 → 슬라이드 삽입 연동
- Presentation 모드 (풀스크린)

---

## 2. Data Model Design

### Slide Type

```typescript
type Slide = {
  id: string                    // crypto.randomUUID()
  order: number                 // 정렬 순서 (0-based)
  title: string                 // 슬라이드 제목 (썸네일 표시용)
  htmlContent: string           // 슬라이드 본문 HTML
  speakerNotes: string          // 발표자 노트 (Markdown or plain text)
  annotations: Annotation[]     // 슬라이드 위 주석들
  media: MediaRef[]             // 첨부된 이미지/GIF 참조
  arxivChart: ArxivChart | null // arXiv 추출 차트 데이터
  createdAt: string
  updatedAt: string
}

type Annotation = {
  id: string
  text: string
  color: string                 // 하이라이트 색상
  position: { x: number; y: number }  // 슬라이드 내 상대 위치 (%)
}

type MediaRef = {
  id: string
  filename: string              // 원본 파일명
  storedPath: string            // data/media/{projectId}/{filename}
  mimeType: string
  size: number
}

type ArxivChart = {
  arxivId: string
  paperTitle: string
  bars: { label: string; value: number }[]
  inferredColumns: { label: string; value: string }
}
```

### Storage Structure

```
data/
├── projects/
│   └── {projectId}.json        # Project 메타 + slides 배열
└── media/
    └── {projectId}/
        ├── image1.png
        ├── diagram.gif
        └── ...
```

Project JSON 내부에 `slides[]`를 직접 저장합니다. 별도 파일 분리 없이 단일 JSON으로 관리하여 복잡도를 낮춥니다. 미디어 파일만 별도 디렉토리에 저장합니다.

---

## 3. API Design

### Slide Endpoints

| Method | Path | Purpose | Body/Params |
|--------|------|---------|-------------|
| `POST` | `/api/projects/:id/slides` | 새 슬라이드 추가 | `{ title?, htmlContent?, insertAfter? }` |
| `PUT` | `/api/projects/:id/slides/:slideId` | 슬라이드 수정 | `{ title?, htmlContent?, speakerNotes?, order? }` |
| `DELETE` | `/api/projects/:id/slides/:slideId` | 슬라이드 삭제 | - |
| `PUT` | `/api/projects/:id/slides/reorder` | 순서 변경 | `{ slideIds: string[] }` |

### Media Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/projects/:id/media` | 이미지/GIF 업로드 (multipart) |
| `GET` | `/api/media/:projectId/:filename` | 미디어 파일 서빙 |
| `DELETE` | `/api/projects/:id/media/:mediaId` | 미디어 삭제 |

### arXiv Integration (기존 확장)

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/projects/:id/slides/:slideId/arxiv` | arXiv 추출 → 슬라이드에 차트 삽입 |

---

## 4. Frontend Architecture

### View Flow

```
Dashboard  →  Project Detail  →  Slide Editor
(목록)        (슬라이드 목록)     (편집/프리뷰)
```

### Project Detail View (리디자인)

현재 빈 placeholder → 슬라이드 목록 + 관리 UI로 교체:

```
┌─────────────────────────────────────────────────────┐
│  ← Dashboard    📅 Meeting Title                    │
│  Description    [+ Add Slide]  [▶ Present]  [Delete]│
├──────────┬──────────────────────────────────────────┤
│ Slide    │                                          │
│ Thumbnails│     Selected Slide Preview              │
│          │                                          │
│ [1] Title│     (HTML rendered in iframe)            │
│ [2] Title│                                          │
│ [3] Title│                                          │
│          │                                          │
│ [+ Add]  │                                          │
│          ├──────────────────────────────────────────┤
│          │     Speaker Notes                        │
│          │     (editable textarea)                  │
└──────────┴──────────────────────────────────────────┘
```

### Slide Editor View (새 뷰)

슬라이드 썸네일 클릭 시 편집 모드 진입:

```
┌─────────────────────────────────────────────────────┐
│  ← Back to slides    Slide 2/5   [Save] [▶ Present] │
├────────────────────────┬────────────────────────────┤
│                        │                            │
│   HTML Editor          │   Live Preview             │
│   (textarea/code       │   (iframe sandbox)         │
│    editor)             │                            │
│                        │                            │
│                        │                            │
├────────────────────────┴────────────────────────────┤
│  Speaker Notes                        [arXiv URL 📊]│
│  (editable, Markdown-aware)           [Upload 📎]   │
└─────────────────────────────────────────────────────┘
```

### Presentation Mode (풀스크린)

```
┌─────────────────────────────────────────────────────┐
│                                                     │
│              Slide HTML Content                     │
│              (full viewport)                        │
│                                                     │
│                                                     │
│  ← prev                                   next →   │
│                                        [3 / 5] ESC │
└─────────────────────────────────────────────────────┘
```

- 키보드: `←` `→` `Space` `Escape`
- 마우스: 좌/우 클릭 또는 하단 네비게이션
- Speaker notes는 별도 창(또는 하단 토글)으로 표시

---

## 5. HTML Slide Conventions

### Default Slide Template

새 슬라이드 생성 시 기본 HTML 템플릿:

```html
<div class="slide">
  <h1>Slide Title</h1>
  <div class="slide-body">
    <p>Content goes here</p>
  </div>
</div>
```

### Slide CSS (프리뷰/프레젠테이션 공통)

iframe 내부에 주입되는 기본 스타일:

```css
.slide {
  width: 960px;
  height: 540px;          /* 16:9 비율 */
  padding: 48px 64px;
  font-family: 'Sora', sans-serif;
  background: #f5eedf;
  color: #241f19;
  box-sizing: border-box;
  overflow: hidden;
}

.slide h1 { font-family: 'Prata', serif; font-size: 2.4rem; }
.slide h2 { font-family: 'Prata', serif; font-size: 1.8rem; }
.slide p  { font-size: 1.1rem; line-height: 1.6; }
.slide img { max-width: 100%; border-radius: 8px; }

/* arXiv bar chart styles */
.chart-bar { ... }
```

### Media Reference in HTML

업로드된 이미지는 HTML에서 다음과 같이 참조:

```html
<img src="/api/media/{projectId}/{filename}" alt="description" />
```

### arXiv Chart Embed

arXiv 추출 결과를 HTML/CSS 바 차트로 변환하여 삽입:

```html
<div class="arxiv-chart">
  <h3>{paperTitle}</h3>
  <div class="chart-container">
    <div class="chart-bar" style="--value: 85%">
      <span class="bar-label">Model A</span>
      <span class="bar-value">28.4</span>
    </div>
    <!-- ... -->
  </div>
  <p class="chart-caption">{tableCaption}</p>
</div>
```

---

## 6. Implementation Phases

### Phase 1: Data Foundation (Backend)
1. Slide 타입 정의 (TypeScript)
2. Slide CRUD API 엔드포인트 구현
3. Slide reorder API
4. 기존 `PUT /api/projects/:id` 의 slides 필드 검증 강화

### Phase 2: Slide List UI (Frontend)
5. Project Detail 뷰를 슬라이드 목록으로 리디자인
6. 슬라이드 썸네일 사이드바
7. 슬라이드 추가/삭제 UI
8. 드래그 또는 버튼으로 순서 변경

### Phase 3: Slide Editor (Frontend)
9. HTML 에디터 (textarea, 추후 CodeMirror 등으로 업그레이드 가능)
10. 라이브 프리뷰 (sandboxed iframe)
11. Speaker Notes 패널
12. 자동 저장 (debounced)

### Phase 4: Media & arXiv Integration
13. 이미지/GIF 업로드 API + UI
14. arXiv URL 입력 → 차트 HTML 생성 → 슬라이드에 삽입
15. 미디어 서빙 엔드포인트

### Phase 5: Presentation Mode
16. 풀스크린 프레젠테이션 뷰
17. 키보드/마우스 네비게이션
18. Speaker notes 별도 표시 (토글 or 별도 창)

### Phase 6: Polish
19. Slide CSS 테마 시스템
20. 슬라이드 복제 기능
21. 슬라이드 HTML 템플릿 갤러리
22. 반응형 에디터 레이아웃

---

## 7. Technical Considerations

### Dependencies
- **현재만으로 충분**: React, Express, Cheerio — 추가 패키지 불필요 (Phase 1~5)
- **선택적 추가**:
  - `multer` — 이미지 업로드 multipart 처리 (Phase 4에서 필요)
  - `codemirror` or `monaco-editor` — HTML 에디터 고도화 (Phase 6)

### Security
- iframe preview는 `sandbox` 속성 사용 (스크립트 실행 제한)
- 업로드 파일 MIME type 검증 (image/* 만 허용)
- 파일 크기 제한 (5MB per file)
- `resolveWithinProject()` 기존 보안 로직 재사용

### Performance
- 슬라이드 프리뷰: `srcdoc` 방식으로 iframe에 직접 HTML 주입 (네트워크 요청 없음)
- 자동 저장: 500ms debounce
- 썸네일: 슬라이드 제목 텍스트만 표시 (이미지 썸네일은 Phase 6)

---

## 8. Risk & Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| 슬라이드 HTML이 커지면 JSON 파일 비대화 | Medium | 슬라이드 수 제한 (초기 50개), 추후 개별 파일 분리 |
| iframe sandbox가 일부 CSS를 차단 | Low | `allow-same-origin` 추가, 외부 스크립트만 차단 |
| 이미지 업로드 시 디스크 용량 | Medium | 파일당 5MB, 프로젝트당 50MB 상한 |
| arXiv 추출 실패 시 UX | Low | 수동 차트 입력 fallback UI 제공 |
| 동시 편집 충돌 | Low | 단일 사용자 로컬 앱 — 현재 불필요 |
