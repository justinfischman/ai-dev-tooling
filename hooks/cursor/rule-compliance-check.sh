#!/bin/bash
# Cursor afterAgentResponse hook: scan response for rule violations; append to /tmp log. stdout: {}
set +e

log_violation() {
  local log="$1" rule="$2" msg="$3"
  local ts
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null)" || ts="unknown"
  printf '[%s] %s: %s\n' "$ts" "$rule" "$msg" >>"$log" 2>/dev/null || true
}

check_import_logging() {
  local text="$1"
  local line
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" != *"import logging"* && "$line" != *"from logging"* ]]; then
      continue
    fi
    [[ "$line" == *"tests/"* || "$line" == *"test_"* || "$line" == *"conftest"* ]] && continue
    if [[ "$line" == *"import logging"* || "$line" =~ from[[:space:]]+logging[[:space:]]+import ]]; then
      return 0
    fi
  done <<<"$text"
  return 1
}

extract_code_blocks() {
  awk '/^```/{flag=!flag; next} flag{print}' 2>/dev/null
}

main() {
  local input text cid log code
  input="$(cat 2>/dev/null)" || input="{}"

  text="$(/usr/bin/jq -r '.text // ""' <<<"$input" 2>/dev/null)" || text=""
  cid="$(/usr/bin/jq -r '.conversation_id // "unknown"' <<<"$input" 2>/dev/null)" || cid="unknown"

  cid="$(echo "$cid" | tr -cd '[:alnum:]_.-')"
  [[ -z "$cid" ]] && cid="unknown"

  log="/tmp/cursor-violations-${cid}.log"

  code="$(echo "$text" | extract_code_blocks)" || code=""
  [[ -z "$code" ]] && { echo '{}'; return; }

  if echo "$code" | grep -qF '# type: ignore' 2>/dev/null; then
    log_violation "$log" "never-relax-constraints" "# type: ignore detected — fix the type error instead"
  fi
  if echo "$code" | grep -Eq ': Any([^[:alnum:]]|$)' 2>/dev/null; then
    log_violation "$log" "require-type-hints" "Bare \`Any\` type used — use a concrete type, Protocol, or \`object\`"
  fi
  # Match only the forbidden basenames, not e.g. ``_field_helpers.py`` (substring false positive).
  if echo "$code" | grep -qE '(^|[^0-9A-Za-z])(_helpers\.py|_utils\.py|_common\.py)' 2>/dev/null; then
    log_violation "$log" "object-thinking" "Helper/utils file — put behavior on a class instead"
  fi
  if check_import_logging "$code"; then
    log_violation "$log" "require-structured-logging" "Use \`MaestroLogger.get_logger(__name__)\`, not stdlib logging"
  fi
  if echo "$code" | grep -qF 'dict[str, Any]' 2>/dev/null; then
    log_violation "$log" "strict-type-precision" "Use \`dict[str, object]\` or TypedDict instead"
  fi
  if echo "$code" | grep -qiE 'TODO:[[:space:]]*add tests|I'\''ll add tests later' 2>/dev/null; then
    log_violation "$log" "test-driven-development" "Tests must be written first, not deferred"
  fi

  echo '{}'
}

out="$(main 2>/dev/null)" || out='{}'
if [[ -z "$out" ]] || ! echo "$out" | /usr/bin/jq -e . >/dev/null 2>&1; then
  echo '{}'
else
  echo "$out"
fi
exit 0
