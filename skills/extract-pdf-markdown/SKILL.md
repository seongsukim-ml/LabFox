---
name: extract-pdf-markdown
description: Convert PDFs and document images into Markdown and structured extraction outputs with MinerU CLI. Use this skill when asked to parse PDFs, OCR scanned files, preserve tables/formulas/layout, process batches of documents, or run repeatable document-to-Markdown workflows.
---

# Extract Pdf Markdown

## Overview

Run a consistent, repeatable PDF extraction workflow built around `mineru`.
Produce clean Markdown and structured artifacts while choosing the right backend for hardware and quality constraints.
Manage outputs by `project/meeting` subdirectories while keeping input PDFs in one centralized library.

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

Use the managed helper script for project/meeting organization:

```bash
bash scripts/run_extract_managed.sh \
  --input <pdf_path> \
  --workspace <workspace_root> \
  --project <project_name> \
  --meeting <meeting_name> \
  [--backend <backend>] \
  [--method <method>] \
  [--url <server_url>]
```

Examples:

```bash
# Project/meeting managed extraction (CPU-safe)
bash scripts/run_extract_managed.sh \
  --input ./docs/kickoff.pdf \
  --workspace ./knowledge \
  --project "labfox" \
  --meeting "kickoff" \
  --backend pipeline \
  --method auto

# Better quality on local acceleration hardware
bash scripts/run_extract_managed.sh \
  --input ./docs/spec.pdf \
  --workspace ./knowledge \
  --project "labfox" \
  --meeting "spec-review" \
  --backend hybrid-auto-engine \
  --method auto

# Remote server mode
bash scripts/run_extract_managed.sh \
  --input ./docs/design.pdf \
  --workspace ./knowledge \
  --project "labfox" \
  --meeting "design-review" \
  --backend hybrid-http-client \
  --method auto \
  --url http://127.0.0.1:30000
```

Low-level direct run (no directory policy):

```bash
bash scripts/run_extract.sh <input_path> <output_dir> [backend] [method] [url]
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

## Directory Policy

- Centralized PDF library:
  - Default: `<workspace_root>/_pdf_library`
  - File naming: `<sha256>__<normalized-name>.pdf` (de-dup by content hash)
- Extraction output:
  - `<workspace_root>/projects/<project>/meetings/<meeting>/<YYYY-MM-DD>/<run-tag>/extracted/`
- Traceability files per run:
  - `source.pdf` symlink to centralized PDF
  - `run-info.txt` metadata snapshot

For full details, read `references/directory-layout.md`.

## Resources

- Script: `scripts/run_extract.sh`
- Script: `scripts/run_extract_managed.sh`
- Backend guide: `references/backend-selection.md`
- Layout guide: `references/directory-layout.md`
