#!/bin/bash
# Universal PostToolUse (Edit|Write): log edited file paths; flag helper files and oversized files.
INPUT=$(cat) || INPUT="{}"

FILE_PATH=$(echo "$INPUT" | /usr/bin/jq -r '.tool_input.file_path // empty' 2>/dev/null) || FILE_PATH=""
SESSION_ID=$(echo "$INPUT" | /usr/bin/jq -r '.session_id // "unknown"' 2>/dev/null) || SESSION_ID="unknown"

LOGFILE="/tmp/ai-violations-${SESSION_ID}.log"
EDITS_LOG="/tmp/ai-edits-${SESSION_ID}.log"
TS=$(date +%Y-%m-%dT%H:%M:%S)
BASENAME=""
[[ -n "$FILE_PATH" ]] && BASENAME=$(basename -- "$FILE_PATH" 2>/dev/null) || true

log_line() {
  echo "$1" >>"$LOGFILE" 2>/dev/null || true
}

[[ -n "$FILE_PATH" ]] && echo "$FILE_PATH" >>"$EDITS_LOG" 2>/dev/null || true

case "$BASENAME" in
  _helpers.py|_utils.py|_common.py)
    log_line "[$TS] VIOLATION (object-thinking): Helper file written: $FILE_PATH — prefer proper classes with owned state"
    ;;
esac

if [[ -n "$BASENAME" && "$BASENAME" == .env* && "$BASENAME" != ".gitignore" ]]; then
  log_line "[$TS] WARNING (no-hardcoded-credentials): Env file written: $FILE_PATH"
fi

# Warn on code files >300 lines (excluding schemas, tests, markdown, lockfiles, data manifests)
if [[ -n "$FILE_PATH" && -f "$FILE_PATH" ]]; then
  if [[ $(wc -l < "$FILE_PATH") -gt 300 \
    && "$FILE_PATH" != */openapi/* \
    && "$BASENAME" != test_* \
    && "$BASENAME" != *_test.* \
    && "$BASENAME" != *.test.* \
    && "$BASENAME" != *.plan.md \
    && "$BASENAME" != *.md \
    && "$BASENAME" != *.json \
    && "$BASENAME" != *.yaml \
    && "$BASENAME" != *.yml \
    && "$BASENAME" != *.lock \
    && "$BASENAME" != *.toml ]]; then
    log_line "[$TS] WARNING (file-line-count): File has too many lines (>300): $FILE_PATH"
  fi
fi

exit 0
