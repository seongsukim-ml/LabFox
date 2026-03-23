# LabFox

LabFox is a slide-first tool for AI-assisted research presentations.
The core principle is simple: **less text, stronger visuals**.

## Brand Images

These are the two visual assets used for project branding:

![LabFox Research Fox](images/base.png)
![LabFox Logo](images/logo.png)

## Core Features

- Slide-by-slide annotation
  - Add agent feedback per slide (`Needs Fix`, `Idea`, `Question`)
- Image/GIF upload
  - Upload visual assets and preview immediately
- Speaker notes with reasoning trace
  - Keep per-slide reasoning notes
  - Auto-append trace when generating charts from arXiv
- arXiv link -> main table inference -> bar chart generation
  - Pull table content from ar5iv HTML
  - Infer the main numeric table
  - Infer label/value columns and render a CSS/HTML bar chart
- CSS/HTML bar chart + diagram rendering
  - Uses DOM/CSS rendering (easy to style and customize)
- Keynote-style optimization
  - `Optimize for keynote style` button compresses long text

## Tech Stack

- Frontend: React + TypeScript + Vite
- Backend: Express + Cheerio
- Data sources: arXiv API (title), ar5iv HTML (table extraction)

## Local Development

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:8787`

Production build/run:

```bash
npm run build
npm run start
```

## API

### `POST /api/arxiv/extract`

Request body:

```json
{
  "url": "https://arxiv.org/abs/1706.03762"
}
```

Sample response:

```json
{
  "arxivId": "1706.03762",
  "paperTitle": "Attention Is All You Need",
  "sourceUrl": "https://ar5iv.org/html/1706.03762",
  "tableCaption": "Table 2: ...",
  "bars": [
    { "label": "Base", "value": 27.3 },
    { "label": "Big", "value": 28.4 }
  ],
  "inferredColumns": {
    "label": "Model",
    "value": "BLEU"
  }
}
```

## Publish to GitHub

```bash
git init
git add .
git commit -m "feat: bootstrap LabFox slide tooling"
git branch -M main
git remote add origin https://github.com/<your-id>/LabFox.git
git push -u origin main
```

## Current Limitations

- Some papers are not available as clean ar5iv HTML.
- Main-table inference may fail on complex table layouts.
- Only JSON export is implemented now (PPTX/PDF export is not yet included).
