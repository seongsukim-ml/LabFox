# Directory Layout Policy

Use this structure to separate project/meeting outputs while centralizing PDFs.

```text
<workspace_root>/
  _pdf_library/
    <sha256>__<normalized-filename>.pdf
  projects/
    <project-slug>/
      meetings/
        <meeting-slug>/
          <YYYY-MM-DD>/
            <run-tag>/
              source.pdf      # symlink to _pdf_library file
              run-info.txt    # execution metadata
              extracted/      # MinerU output directory
```

## Why This Structure

- Keep one canonical copy of each PDF by content hash.
- Avoid duplicate storage across meetings.
- Preserve a stable audit trail for each extraction run.
- Allow multiple reruns on the same date with unique `run-tag`.

## Defaults and Overrides

- Central library default: `<workspace_root>/_pdf_library`
- Override with `PDF_LIBRARY_ROOT=/custom/path`
- Date folder default: current date
  - Override with `MEETING_DATE=YYYY-MM-DD`
- Run folder default: current timestamp `YYYYMMDD-HHMMSS`
  - Override with `RUN_TAG=<custom-tag>`
