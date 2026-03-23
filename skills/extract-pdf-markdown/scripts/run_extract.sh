#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/run_extract.sh <input_path> <output_dir> [backend] [method] [url]

Arguments:
  input_path  Input file or directory
  output_dir  Output directory
  backend     pipeline | hybrid-auto-engine | hybrid-http-client | vlm-auto-engine | vlm-http-client
              Default: pipeline
  method      auto | txt | ocr
              Default: auto
  url         Required only for *-http-client backends

Optional env:
  MINERU_SOURCE  huggingface | modelscope | local
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

if [[ $# -lt 2 ]]; then
  usage
  exit 2
fi

if ! command -v mineru >/dev/null 2>&1; then
  cat <<'EOF' >&2
mineru command was not found.

Install one of:
  uv pip install "mineru[all]"
  pip install "mineru[all]"
EOF
  exit 127
fi

input_path="$1"
output_dir="$2"
backend="${3:-pipeline}"
method="${4:-auto}"
url="${5:-}"

if [[ ! -e "$input_path" ]]; then
  echo "Input path does not exist: $input_path" >&2
  exit 1
fi

case "$backend" in
  pipeline|hybrid-auto-engine|hybrid-http-client|vlm-auto-engine|vlm-http-client) ;;
  *)
    echo "Unsupported backend: $backend" >&2
    exit 2
    ;;
esac

case "$method" in
  auto|txt|ocr) ;;
  *)
    echo "Unsupported method: $method" >&2
    exit 2
    ;;
esac

mkdir -p "$output_dir"

cmd=(mineru -p "$input_path" -o "$output_dir" -b "$backend" -m "$method")

if [[ -n "${MINERU_SOURCE:-}" ]]; then
  cmd+=(--source "$MINERU_SOURCE")
fi

if [[ "$backend" == *http-client ]]; then
  if [[ -z "$url" ]]; then
    echo "Backend '$backend' requires URL argument for -u." >&2
    exit 2
  fi
  cmd+=(-u "$url")
fi

echo "Running: ${cmd[*]}"
"${cmd[@]}"
echo "Extraction completed: $output_dir"
