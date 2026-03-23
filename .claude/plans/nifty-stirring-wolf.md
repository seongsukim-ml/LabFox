# HTML 템플릿 기반 슬라이드 빌더 + PPT 내보내기

## Context

LabFox는 현재 파일 브라우저 + HTML 에디터/프리뷰어로 구성되어 있음. 사용자가 요청한 기능은:
1. **미리 정의된 HTML 템플릿**으로 슬라이드를 만들고 내용을 채워넣는 슬라이드 빌더
2. **프레젠테이션 모드** (전체 화면 슬라이드쇼)
3. **PPT 내보내기** (HTML → 스크린샷 이미지 → .pptx)

## 새 의존성

- `html-to-image` — HTML을 PNG 이미지로 변환 (클라이언트 사이드)
- `pptxgenjs` — .pptx 파일 생성 (클라이언트 사이드)

## 데이터 모델

```
Presentation { title, slides[], theme, createdAt, updatedAt }
Slide { id, content: SlideContent, notes }
SlideContent = discriminated union on template field:
  - title: { title, subtitle, author, date }
  - content: { heading, body, footnote }
  - image-caption: { heading, imageUrl, caption }
  - two-column: { heading, leftBody, rightBody }
  - chart-data: { heading, bars[], valueLabel, source }
```

## 컴포넌트 구조

```
App.tsx (수정: 모드 토글 추가)
  ├── ModeToggle (new)
  ├── [mode=browser] FileBrowser (기존 코드 추출)
  └── [mode=slides] SlideBuilder (new)
       ├── PresentationToolbar — 제목, Present, Export PPT, Save
       ├── SlideSidebar — 썸네일 목록, 추가/삭제/순서변경
       ├── SlideEditor — 템플릿별 입력 폼
       ├── SlidePreview — iframe srcdoc 미리보기
       ├── PresentationMode — 전체화면 슬라이드쇼
       └── ExportDialog — PPT 내보내기 진행상황
```

## 파일 구조

```
src/
  types/slides.ts              — 타입 정의
  utils/slideId.ts             — ID 생성
  utils/exportPptx.ts          — PPT 내보내기 로직
  templates/index.ts           — 레지스트리 + 공통 래퍼
  templates/titleSlide.ts
  templates/contentSlide.ts
  templates/imageCaptionSlide.ts
  templates/twoColumnSlide.ts
  templates/chartDataSlide.ts
  hooks/usePresentation.ts     — 슬라이드 상태 관리
  components/FileBrowser.tsx   — 기존 App.tsx 코드 추출
  components/ModeToggle.tsx
  components/SlideBuilder.tsx
  components/SlideSidebar.tsx
  components/SlideThumbnail.tsx
  components/TemplateSelector.tsx
  components/SlideEditor.tsx
  components/SlidePreview.tsx
  components/PresentationToolbar.tsx
  components/PresentationMode.tsx
  components/ExportDialog.tsx
  styles/slide-builder.css
```

## 구현 순서

### Phase 1: 기반 작업
1. `npm install html-to-image pptxgenjs`
2. `src/types/slides.ts` — 타입 정의
3. `src/utils/slideId.ts` — crypto.randomUUID() 래퍼
4. 5개 HTML 템플릿 (`src/templates/*`) — 각각 960×540 고정 뷰포트 HTML 렌더링 함수
5. `src/hooks/usePresentation.ts` — 슬라이드 CRUD, 순서 변경, JSON 직렬화

### Phase 2: UI 리팩토링 + 슬라이드 빌더
6. 기존 App.tsx의 파일 브라우저 코드를 `FileBrowser.tsx`로 추출
7. `ModeToggle.tsx` — File Browser / Slide Builder 전환
8. App.tsx 수정 — 모드 상태 + 조건부 렌더링
9. `SlideBuilder.tsx` — 3열 레이아웃 컨테이너
10. `SlideSidebar.tsx` + `SlideThumbnail.tsx` — 좌측 썸네일 패널
11. `TemplateSelector.tsx` — 새 슬라이드 추가 시 템플릿 선택 팝오버
12. `SlideEditor.tsx` — 템플릿별 폼 (인라인 구현)
13. `SlidePreview.tsx` — iframe srcdoc 미리보기
14. `PresentationToolbar.tsx` — 상단 툴바
15. `styles/slide-builder.css` — 스타일

### Phase 3: 프레젠테이션 모드
16. `PresentationMode.tsx` — 전체화면, 키보드 네비게이션, 슬라이드 번호

### Phase 4: PPT 내보내기
17. `src/utils/exportPptx.ts` — 오프스크린 div 렌더링 → html-to-image → pptxgenjs
18. `ExportDialog.tsx` — 진행 표시 UI

### Phase 5: 통합 + 검증
19. `.labfox.json` 파일 저장/불러오기 (기존 파일 API 활용)
20. `npm run lint && npm run build` 검증

## 핵심 설계 결정

- **슬라이드 = 자체 CSS가 포함된 독립 HTML 문서** → 프리뷰, 프레젠테이션, PPT 캡처 모두 동일한 HTML 사용
- **iframe srcdoc으로 미리보기** → 슬라이드 CSS와 앱 CSS 격리 (기존 패턴 유지)
- **PPT 캡처: 오프스크린 div** → iframe 캡처의 크로스오리진 문제 회피
- **서버 변경 없음** — 모든 새 기능은 클라이언트 사이드
- **기존 파일 API 재사용** — 프레젠테이션 JSON 저장/로드

## 검증

```bash
npm run lint
npm run build
```

개발 서버에서 확인:
1. 모드 전환 (File Browser ↔ Slide Builder)
2. 템플릿 선택 → 내용 입력 → 미리보기 확인
3. 슬라이드 추가/삭제/순서 변경
4. 프레젠테이션 모드 (전체화면, 키보드 네비게이션)
5. PPT 내보내기 → .pptx 다운로드 → PowerPoint에서 열기 확인

## 수정할 기존 파일

- `src/App.tsx` — 모드 토글 추가, FileBrowser 분리
- `src/App.css` — 모드 토글 스타일 추가
- `package.json` — 새 의존성 추가
