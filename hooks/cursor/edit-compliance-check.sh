#!/bin/bash
INPUT=$(cat) || INPUT="{}"

FILE_PATH=$(echo "$INPUT" | /usr/bin/jq -r '.file_path // empty' 2>/dev/null) || FILE_PATH=""
CONV_ID=$(echo "$INPUT" | /usr/bin/jq -r '.conversation_id // "unknown"' 2>/dev/null) || CONV_ID="unknown"

LOGFILE="/tmp/cursor-violations-${CONV_ID}.log"
EDITS_LOG="/tmp/cursor-edits-${CONV_ID}.log"
TS=$(date +%Y-%m-%dT%H:%M:%S)
BASENAME=""
[[ -n "$FILE_PATH" ]] && BASENAME=$(basename -- "$FILE_PATH" 2>/dev/null) || true

log_line() {
  echo "$1" >>"$LOGFILE" 2>/dev/null || true
}

[[ -n "$FILE_PATH" ]] && echo "$FILE_PATH" >>"$EDITS_LOG" 2>/dev/null || true

case "$BASENAME" in
_helpers.py|_utils.py|_common.py)
  log_line "[$TS] VIOLATION (object-thinking): Helper file written: $FILE_PATH"
  ;;
esac

if [[ -n "$BASENAME" && "$BASENAME" == .env* && "$BASENAME" != ".gitignore" ]]; then
  log_line "[$TS] WARNING (no-hardcoded-credentials): Env file written: $FILE_PATH"
fi

# Merged / generated frontend OpenAPI manifests (often 3k+ lines). Same exemption as max-file-size rule.
# Backend domain OpenAPI fragments under openapi/*.yaml are spec blobs, not hand-maintained modules.
if [[ -n "$FILE_PATH" && -f "$FILE_PATH" ]]; then
  if [[ $(wc -l < "$FILE_PATH") -gt 300 \
    && "$FILE_PATH" != */openapi/*.yaml \
    && "$BASENAME" != test_* \
    && "$BASENAME" != *.test.* \
    && "$BASENAME" != *test* \
    && "$BASENAME" != maestro-frontend.yaml \
    && "$BASENAME" != maestro-spec.json ]]; then
    log_line "[$TS] WARNING (file-line-count): File has too many lines (>300): $FILE_PATH"
  fi
fi

echo '{}'
exit 0
