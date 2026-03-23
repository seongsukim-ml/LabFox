---
name: extract-pdf-markdown
description: Convert PDFs and document images into Markdown and structured extraction outputs with MinerU CLI. Use this skill when asked to parse PDFs, OCR scanned files, preserve tables/formulas/layout, process batches of documents, or run repeatable document-to-Markdown workflows.
---

# Extract Pdf Markdown

## Overview

Run a consistent, repeatable PDF extraction workflow built around `mineru`.
Produce clean Markdown and structured artifacts while choosing the right backend for hardware and quality constraints.

## Workflow Decision Tree

1. Choose backend:
- Use `pipeline` for CPU-only environments or maximum compatibility.
- Use `hybrid-auto-engine` for best local quality when GPU/Apple Silicon is available.
- Use `hybrid-http-client` or `vlm-http-client` when inference runs on a remote OpenAI-compatible server.

2. Choose method:
- Use `auto` by default.
- Use `ocr` for scanned PDFs or image-heavy pages.
- Use `txt` only for clean digital PDFs with selectable text.

## Run Extraction

Use the helper script for consistent command shape and error handling:

```bash
bash scripts/run_extract.sh <input_path> <output_dir> [backend] [method] [url]
```

Examples:

```bash
# CPU-safe default
bash scripts/run_extract.sh ./docs/paper.pdf ./out pipeline auto

# Better quality on local acceleration hardware
bash scripts/run_extract.sh ./docs/paper.pdf ./out hybrid-auto-engine auto

# Force OCR for scanned docs
bash scripts/run_extract.sh ./docs/scan.pdf ./out pipeline ocr

# Remote server mode
bash scripts/run_extract.sh ./docs/paper.pdf ./out hybrid-http-client auto http://127.0.0.1:30000
```

## Validate Results

After each run:
- Check `<output_dir>` for per-document folders and generated `.md` files.
- Re-run with `ocr` when text is missing.
- Re-run with `hybrid-auto-engine` when tables/formulas are degraded.
- Limit pages with `-s`/`-e` during debugging to reduce turnaround time.

## Troubleshoot Fast

- If `mineru` is missing, install:
```bash
uv pip install "mineru[all]"
```
or
```bash
pip install "mineru[all]"
```

- If HuggingFace access is blocked, switch model source:
```bash
export MINERU_MODEL_SOURCE=modelscope
```

- If memory is tight, use `pipeline` backend and reduce pages.

## Resources

- Script: `scripts/run_extract.sh`
- Backend guide: `references/backend-selection.md`
