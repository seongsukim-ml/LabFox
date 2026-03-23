#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage:
  bash scripts/run_extract_managed.sh \
    --input <pdf_path> \
    --workspace <workspace_root> \
    --project <project_name> \
    --meeting <meeting_name> \
    [--backend <backend>] \
    [--method <method>] \
    [--url <server_url>]

Required:
  --input       Input PDF path
  --workspace   Root directory for managed outputs
  --project     Project name (normalized to slug)
  --meeting     Meeting name (normalized to slug)

Optional:
  --backend     pipeline | hybrid-auto-engine | hybrid-http-client | vlm-auto-engine | vlm-http-client
                Default: pipeline
  --method      auto | txt | ocr
                Default: auto
  --url         Required only for *-http-client backends

Optional env:
  PDF_LIBRARY_ROOT  Central PDF repository path (default: <workspace>/_pdf_library)
  MEETING_DATE      Date folder (default: YYYY-MM-DD today)
  RUN_TAG           Run folder (default: YYYYMMDD-HHMMSS)
  MINERU_SOURCE     huggingface | modelscope | local (passed through to run_extract.sh)
EOF
}

slugify() {
  local value="$1"
  value="$(printf '%s' "$value" | tr '[:upper:]' '[:lower:]')"
  value="$(printf '%s' "$value" | sed -E 's/[^a-z0-9]+/-/g; s/^-+//; s/-+$//')"
  if [[ -z "$value" ]]; then
    value="unnamed"
  fi
  printf '%s' "$value"
}

hash_file() {
  local file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  else
    shasum -a 256 "$file" | awk '{print $1}'
  fi
}

input_path=""
workspace_root=""
project_name=""
meeting_name=""
backend="pipeline"
method="auto"
url=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --input)
      input_path="${2:-}"
      shift 2
      ;;
    --workspace)
      workspace_root="${2:-}"
      shift 2
      ;;
    --project)
      project_name="${2:-}"
      shift 2
      ;;
    --meeting)
      meeting_name="${2:-}"
      shift 2
      ;;
    --backend)
      backend="${2:-}"
      shift 2
      ;;
    --method)
      method="${2:-}"
      shift 2
      ;;
    --url)
      url="${2:-}"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage
      exit 2
      ;;
  esac
done

if [[ -z "$input_path" || -z "$workspace_root" || -z "$project_name" || -z "$meeting_name" ]]; then
  usage
  exit 2
fi

if [[ ! -f "$input_path" ]]; then
  echo "Input file does not exist: $input_path" >&2
  exit 1
fi

project_slug="$(slugify "$project_name")"
meeting_slug="$(slugify "$meeting_name")"
meeting_date="${MEETING_DATE:-$(date +%F)}"
run_tag="${RUN_TAG:-$(date +%Y%m%d-%H%M%S)}"

mkdir -p "$workspace_root"
library_root="${PDF_LIBRARY_ROOT:-$workspace_root/_pdf_library}"
mkdir -p "$library_root"

input_base="$(basename "$input_path")"
input_stem="${input_base%.*}"
input_ext=""
if [[ "$input_base" == *.* ]]; then
  input_ext=".${input_base##*.}"
fi

input_stem_slug="$(slugify "$input_stem")"
file_hash="$(hash_file "$input_path")"
library_pdf="$library_root/${file_hash}__${input_stem_slug}${input_ext}"

if [[ ! -f "$library_pdf" ]]; then
  cp "$input_path" "$library_pdf"
fi

run_root="$workspace_root/projects/$project_slug/meetings/$meeting_slug/$meeting_date/$run_tag"
extract_dir="$run_root/extracted"
mkdir -p "$extract_dir"

ln -sfn "$library_pdf" "$run_root/source.pdf"

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
"$script_dir/run_extract.sh" "$library_pdf" "$extract_dir" "$backend" "$method" "$url"

cat > "$run_root/run-info.txt" <<EOF
project=$project_name
project_slug=$project_slug
meeting=$meeting_name
meeting_slug=$meeting_slug
meeting_date=$meeting_date
run_tag=$run_tag
original_input=$input_path
central_pdf=$library_pdf
backend=$backend
method=$method
extract_dir=$extract_dir
EOF

echo "Managed extraction completed."
echo "Run directory : $run_root"
echo "Extract output: $extract_dir"
echo "Central PDF   : $library_pdf"
