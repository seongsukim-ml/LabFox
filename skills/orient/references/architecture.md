# LabFox Architecture Reference

## System Diagram

```
┌─────────────────────────────────────────────────────┐
│                    Browser                          │
│                                                     │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ File Tree│  │   Editor     │  │ HTML Preview │  │
│  │ (left)   │  │  (center)    │  │   (right)    │  │
│  └────┬─────┘  └──────┬───────┘  └──────┬───────┘  │
│       │               │                 │           │
│       └───────────┬────┘─────────────────┘           │
│                   │                                  │
│            React State (App.tsx)                     │
│                   │                                  │
│            fetch('/api/...')                         │
└───────────────────┼─────────────────────────────────┘
                    │
          ┌─────────▼─────────┐
          │  Vite Dev Proxy   │  (dev only, port 5173 → 8787)
          └─────────┬─────────┘
                    │
┌───────────────────▼─────────────────────────────────┐
│              Express Server (port 8787)              │
│                                                      │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  │
│  │ /api/fs/*  │  │/api/arxiv/* │  │ Static serve │  │
│  │ File I/O   │  │Table extract│  │  SPA + files │  │
│  └─────┬──────┘  └──────┬──────┘  └──────────────┘  │
│        │                │                            │
│   Local Files      ar5iv.org                         │
│                   (Cheerio parse)                    │
└──────────────────────────────────────────────────────┘
```

## Request Lifecycle

### File Operations

```
1. User clicks file in tree
2. App.tsx: openFile(path) → fetch GET /api/fs/file?path=...
3. server/index.js: resolveWithinProject(path) → fs.readFile → respond
4. App.tsx: setState({ editorValue, savedValue }) → render editor
5. User edits → dirty state detected (editorValue !== savedValue)
6. User saves (Ctrl+S / button) → fetch PUT /api/fs/file { path, content }
7. server/index.js: write file → respond with metadata
8. App.tsx: setState({ savedValue: content }) → dirty cleared
```

### arXiv Extraction

```
1. User submits arXiv URL
2. fetch POST /api/arxiv/extract { url }
3. server/index.js:
   a. Parse arxiv ID from URL (supports abs, pdf, ar5iv formats)
   b. Fetch ar5iv HTML: https://ar5iv.org/html/{id}
   c. Parse with Cheerio, extract all <table> elements
   d. Score each table:
      - numericCells × 2
      - rowCount
      - has caption? +3
      - colCount >= 3? +2
      - numericDensity × 8
   e. Pick highest-scoring table
   f. Infer label column (most text) and value column (most numbers)
   g. Extract rows → top 8 bars sorted by value
   h. Fetch paper title from arXiv API
4. Return { arxivId, paperTitle, bars, inferredColumns, ... }
```

## Security Boundaries

| Concern | Protection |
|---------|-----------|
| Path traversal | `resolveWithinProject()` — resolved path must start with project root |
| Binary upload | Null-byte scan + suspicious byte ratio check (>30%) |
| Payload size | Express JSON limit: 10MB |
| CORS | Enabled for dev convenience |

## State Management

No external state library. All state in `App.tsx` via `useState`:

| State | Type | Purpose |
|-------|------|---------|
| `tree` | TreeNode[] | File/directory hierarchy |
| `selectedFile` | string | Currently open file path |
| `editorValue` | string | Current editor content |
| `savedValue` | string | Last saved content (dirty detection) |
| `previewVersion` | number | Incremented to force iframe reload |
| `status` | string | User-facing status message |
| `error` | string | Error message display |
