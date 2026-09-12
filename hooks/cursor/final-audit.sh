#!/bin/bash
# Cursor stop hook: surface violations + doc-update warning. stdout: JSON.
set +e

check_doc_updates() {
  local cid="$1" edits_log="/tmp/cursor-edits-${cid}.log"
  local changed_py changed_docs
  if [[ ! -s "$edits_log" ]]; then
    return 1
  fi
  changed_py="$(grep -c '\.py$' "$edits_log" 2>/dev/null | tr -d ' ')" || changed_py="0"
  changed_docs="$(grep -cE '(README\.md|AGENTS\.md|\.note-md)' "$edits_log" 2>/dev/null | tr -d ' ')" || changed_docs="0"
  [[ -z "$changed_py" ]] && changed_py="0"
  [[ -z "$changed_docs" ]] && changed_docs="0"
  if (( changed_py > 0 )) && (( changed_docs == 0 )); then
    return 0
  fi
  return 1
}

check_test_updates() {
  local cid="$1" edits_log="/tmp/cursor-edits-${cid}.log"
  if [[ ! -s "$edits_log" ]]; then
    return 1
  fi
  local src_count test_count untested_files=""
  src_count="$(grep '\.py$' "$edits_log" 2>/dev/null \
    | grep -cvE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
    | tr -d ' ')" || src_count="0"
  test_count="$(grep '\.py$' "$edits_log" 2>/dev/null \
    | grep -cE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
    | tr -d ' ')" || test_count="0"
  [[ -z "$src_count" ]] && src_count="0"
  [[ -z "$test_count" ]] && test_count="0"
  if (( src_count > 0 )) && (( test_count == 0 )); then
    untested_files="$(grep '\.py$' "$edits_log" 2>/dev/null \
      | grep -vE '(^|/)tests?/|/test_|_test\.py$|conftest\.py$' 2>/dev/null \
      | sort -u 2>/dev/null)" || untested_files=""
    UNTESTED_FILE_LIST="$untested_files"
    return 0
  fi
  return 1
}

main() {
  local input cid loop_count log content n msg doc_warn has_content

  input="$(cat 2>/dev/null)" || input="{}"

  cid="$(/usr/bin/jq -r '.conversation_id // "unknown"' <<<"$input" 2>/dev/null)" || cid="unknown"
  loop_count="$(/usr/bin/jq -r '.loop_count // 0' <<<"$input" 2>/dev/null)" || loop_count="0"

  cid="$(echo "$cid" | tr -cd '[:alnum:]_.-')"
  [[ -z "$cid" ]] && cid="unknown"

  log="/tmp/cursor-violations-${cid}.log"
  [[ "$loop_count" =~ ^[0-9]+$ ]] || loop_count=0

  if (( loop_count >= 2 )); then
    echo '{}'
    exit 0
  fi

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

  if check_doc_updates "$cid"; then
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
  if check_test_updates "$cid"; then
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
    /usr/bin/jq -n --arg m "$msg" '{followup_message: $m}' 2>/dev/null
  else
    echo '{}'
  fi
}

out="$(main 2>/dev/null)" || out=""
if [[ -z "$out" ]] || ! echo "$out" | /usr/bin/jq -e . >/dev/null 2>&1; then
  echo '{}'
else
  echo "$out"
fi
exit 0
