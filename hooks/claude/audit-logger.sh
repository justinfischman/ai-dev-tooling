#!/bin/bash
# PostToolUse (Bash): log shell commands to a daily audit file.
INPUT=$(cat) || INPUT="{}"
LOGFILE="/tmp/claude-audit-$(date +%Y-%m-%d).log"
TS=$(date +%Y-%m-%dT%H:%M:%S)

LINE=$(echo "$INPUT" | /usr/bin/jq -c --arg ts "$TS" '{
  ts: $ts,
  session: (.session_id // ""),
  cmd: ((.tool_input.command // "") | if length > 200 then .[0:200] else . end),
  cwd: (.cwd // "")
}' 2>/dev/null) || true

if [[ -n "$LINE" ]]; then
  echo "$LINE" >>"$LOGFILE" 2>/dev/null || true
fi

exit 0
