# LabFox

<p align="center">
  <img src="images/logo.png" alt="LabFox Logo" width="240" />
</p>

LabFox is a **slide-first web tool** for AI-assisted research presentations.
Browse, edit, and preview project files — all in one place.

## Features

| Feature | Description |
|---------|-------------|
| File browser | Tree-based navigation of all project files |
| Code editor | In-browser editing with save (Ctrl/Cmd+S) |
| HTML preview | Live preview pane for `.html` files, auto-refreshes on save |
| Project & Meeting folders | Organize work into separate project / meeting directories |
| arXiv chart generation | Paste an arXiv URL to extract tables and render bar charts |
| Slide annotations | Per-slide agent feedback (`Needs Fix`, `Idea`, `Question`) |
| Speaker notes | Reasoning traces auto-appended on chart generation |

## Tech Stack

- **Frontend:** React 19 + TypeScript + Vite 8
- **Backend:** Express 5 + Cheerio
- **Data:** arXiv API (title), ar5iv HTML (table extraction)

## Getting Started

```bash
# Install dependencies
npm install

# Start dev servers (frontend + API concurrently)
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:8787

### Production

```bash
npm run build
npm run start    # serves built frontend + API on :8787
```

## Project Structure

```
LabFox/
├── server/
│   └── index.js          # Express API server
├── src/
│   ├── App.tsx            # Main React application
│   ├── App.css            # Application styles
│   ├── index.css          # Global styles & CSS variables
│   └── main.tsx           # Entry point
├── workspace/             # Managed project & meeting folders
│   ├── projects/          # Per-project folders
│   └── meetings/          # Per-meeting folders
├── images/                # Brand assets (logo, base)
├── public/                # Static assets (favicon, icons)
└── skills/                # Claude skill definitions
```

## API Reference

### Health check

```
GET /api/health
```

### Filesystem

```
GET  /api/fs/list?dir=<path>       # List directory contents
GET  /api/fs/file?path=<path>      # Read a file
PUT  /api/fs/file                   # Save a file  { path, content }
```

### Workspace (Projects & Meetings)

```
GET  /api/workspace/list?type=projects|meetings   # List folders
POST /api/workspace/create                         # Create folder  { type, name }
```

### arXiv extraction

```
POST /api/arxiv/extract             # { url: "https://arxiv.org/abs/<id>" }
```

Returns inferred bar chart data (`bars`, `inferredColumns`, `paperTitle`, `tableCaption`).

## Limitations

- Some arXiv papers lack clean ar5iv HTML, so table extraction may fail.
- Main-table inference can miss complex or multi-level table layouts.
- Export is JSON-only for now (PPTX/PDF export not yet available).
