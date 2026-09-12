#!/bin/bash
# Stop hook: surface violations + doc/test gap warnings. stdout is injected as context.
# Runs after rule-compliance-check.sh has written to the violations log.
set +e

check_doc_updates() {
  local session_id="$1" edits_log="/tmp/claude-edits-${session_id}.log"
  local changed_py changed_docs
  if [[ ! -s "$edits_log" ]]; then return 1; fi
  changed_py="$(grep -c '\.py$' "$edits_log" 2>/dev/null | tr -d ' ')" || changed_py="0"
  changed_docs="$(grep -cE '(README\.md|AGENTS\.md|\.note-md)' "$edits_log" 2>/dev/null | tr -d ' ')" || changed_docs="0"
  [[ -z "$changed_py" ]] && changed_py="0"
  [[ -z "$changed_docs" ]] && changed_docs="0"
  if (( changed_py > 0 )) && (( changed_docs == 0 )); then return 0; fi
  return 1
}

check_test_updates() {
  local session_id="$1" edits_log="/tmp/claude-edits-${session_id}.log"
  if [[ ! -s "$edits_log" ]]; then return 1; fi
  local src_count test_count
  src_count="$(grep '\.py$' "$edits_log" 2>/dev/null \
    | grep -cvE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
    | tr -d ' ')" || src_count="0"
  test_count="$(grep '\.py$' "$edits_log" 2>/dev/null \
    | grep -cE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
    | tr -d ' ')" || test_count="0"
  [[ -z "$src_count" ]] && src_count="0"
  [[ -z "$test_count" ]] && test_count="0"
  if (( src_count > 0 )) && (( test_count == 0 )); then
    UNTESTED_FILE_LIST="$(grep '\.py$' "$edits_log" 2>/dev/null \
      | grep -vE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
      | sort -u 2>/dev/null)" || UNTESTED_FILE_LIST=""
    return 0
  fi
  return 1
}

main() {
  local input session_id log content n msg doc_warn has_content

  input="$(cat 2>/dev/null)" || input="{}"

  # Skip re-runs triggered by this hook's own output to prevent infinite loops
  stop_hook_active="$(/usr/bin/jq -r '.stop_hook_active // false' <<<"$input" 2>/dev/null)" || stop_hook_active="false"
  if [[ "$stop_hook_active" == "true" ]]; then exit 0; fi

  session_id="$(/usr/bin/jq -r '.session_id // "unknown"' <<<"$input" 2>/dev/null)" || session_id="unknown"
  session_id="$(echo "$session_id" | tr -cd '[:alnum:]_.-')"
  [[ -z "$session_id" ]] && session_id="unknown"

  log="/tmp/claude-violations-${session_id}.log"
  msg=""
  has_content=false

  if [[ -s "$log" ]]; then
    content="$(cat "$log" 2>/dev/null)" || content=""
    n="$(wc -l <"$log" 2>/dev/null | tr -d ' ')" || n="0"
    [[ -z "$n" ]] && n="0"
    : >"$log" 2>/dev/null || true
    msg="Rule compliance audit found ${n} violation(s):
${content}
Please review and fix these before finishing."
    has_content=true
  fi

  if check_doc_updates "$session_id"; then
    doc_warn="Documentation reminder: Python files were modified but no README.md, AGENTS.md, or _notes were updated. Review whether documentation needs updating."
    if $has_content; then
      msg="${msg}

${doc_warn}"
    else
      msg="$doc_warn"
    fi
    has_content=true
  fi

  UNTESTED_FILE_LIST=""
  if check_test_updates "$session_id"; then
    test_warn="Test coverage gap: Python source files were modified but NO test files were created or updated. Files without corresponding test changes:
${UNTESTED_FILE_LIST}
You MUST add or update tests for these changes before finishing."
    if $has_content; then
      msg="${msg}

${test_warn}"
    else
      msg="$test_warn"
    fi
    has_content=true
  fi

  if $has_content; then
    printf '%s\n' "$msg"
  fi
}

main 2>/dev/null || true
exit 0
