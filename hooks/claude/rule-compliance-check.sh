#!/bin/bash
# Stop hook: scan edited Python files for rule violations. Writes to violations log.
# Runs before final-audit.sh which surfaces the violations as context.
# Rewrites the Cursor afterAgentResponse approach: scans actual files instead of response text.
set +e

log_violation() {
  local log="$1" rule="$2" msg="$3"
  local ts
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null)" || ts="unknown"
  printf '[%s] %s: %s\n' "$ts" "$rule" "$msg" >>"$log" 2>/dev/null || true
}

main() {
  local input session_id edits_log violations_log stop_hook_active py_files

  input="$(cat 2>/dev/null)" || input="{}"

  # Skip re-runs triggered by this hook's output to prevent infinite loops
  stop_hook_active="$(/usr/bin/jq -r '.stop_hook_active // false' <<<"$input" 2>/dev/null)" || stop_hook_active="false"
  if [[ "$stop_hook_active" == "true" ]]; then
    exit 0
  fi

  session_id="$(/usr/bin/jq -r '.session_id // "unknown"' <<<"$input" 2>/dev/null)" || session_id="unknown"
  session_id="$(echo "$session_id" | tr -cd '[:alnum:]_.-')"
  [[ -z "$session_id" ]] && session_id="unknown"

  edits_log="/tmp/claude-edits-${session_id}.log"
  violations_log="/tmp/claude-violations-${session_id}.log"

  [[ -s "$edits_log" ]] || exit 0

  py_files="$(grep '\.py$' "$edits_log" 2>/dev/null | sort -u)" || py_files=""
  [[ -z "$py_files" ]] && exit 0

  while IFS= read -r fpath || [[ -n "$fpath" ]]; do
    [[ -f "$fpath" ]] || continue
    local content fname
    content="$(cat "$fpath" 2>/dev/null)" || continue
    fname="$(basename "$fpath")"

    # Skip test files for most checks (they legitimately use different patterns)
    if [[ "$fname" == test_* || "$fname" == *_test.py || "$fpath" == */tests/* || "$fname" == conftest.py ]]; then
      # Still catch deferred test markers
      if echo "$content" | grep -qiE 'TODO:[[:space:]]*add tests|I'"'"'ll add tests later' 2>/dev/null; then
        log_violation "$violations_log" "test-driven-development" "Deferred test TODO in $fpath — tests must be written first"
      fi
      continue
    fi

    if echo "$content" | grep -qF '# type: ignore' 2>/dev/null; then
      log_violation "$violations_log" "never-relax-constraints" "# type: ignore in $fpath — fix the type error instead"
    fi

    if echo "$content" | grep -Eq ': Any([^[:alnum:]]|$)' 2>/dev/null; then
      log_violation "$violations_log" "require-type-hints" "Bare \`Any\` type in $fpath — use concrete type, Protocol, or \`object\`"
    fi

    if echo "$content" | grep -qE '^import logging$|^from logging import' 2>/dev/null; then
      log_violation "$violations_log" "require-structured-logging" "stdlib logging in $fpath — use MaestroLogger.get_logger(__name__)"
    fi

    if echo "$content" | grep -qF 'dict[str, Any]' 2>/dev/null; then
      log_violation "$violations_log" "strict-type-precision" "dict[str, Any] in $fpath — use dict[str, object] or TypedDict"
    fi

    if echo "$content" | grep -qiE 'TODO:[[:space:]]*add tests|I'"'"'ll add tests later' 2>/dev/null; then
      log_violation "$violations_log" "test-driven-development" "Deferred test TODO in $fpath — tests must be written first"
    fi
  done <<<"$py_files"
}

main 2>/dev/null || true
exit 0
