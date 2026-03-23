# Backend Selection

Use this quick matrix to choose a MinerU backend.

## Choose Backend

- `pipeline`
  - Use for CPU-only or lowest-risk compatibility.
  - Trade-off: lower extraction quality on complex layouts.
- `hybrid-auto-engine`
  - Use for highest local quality with acceleration hardware.
  - Trade-off: higher VRAM and dependency requirements.
- `vlm-auto-engine`
  - Use when you want fully VLM-driven parsing on local acceleration hardware.
  - Trade-off: resource-heavy and slower startup.
- `hybrid-http-client` / `vlm-http-client`
  - Use when inference runs on a remote OpenAI-compatible server.
  - Trade-off: requires server URL and stable network.

## Choose Method

- `auto`: default for most files.
- `ocr`: scanned PDFs, camera captures, or rasterized pages.
- `txt`: clean digital PDFs where text is selectable.

## Fast Recovery Checklist

1. If output misses text, switch method to `ocr`.
2. If formulas/tables are poor, switch backend to `hybrid-auto-engine`.
3. If model download fails via HuggingFace, set `MINERU_MODEL_SOURCE=modelscope`.
4. If memory is limited, switch to `pipeline` and narrow page range.
