#!/bin/bash
INPUT=$(cat) || INPUT="{}"
LOGFILE="/tmp/cursor-audit-$(date +%Y-%m-%d).log"
TS=$(date +%Y-%m-%dT%H:%M:%S)

LINE=$(echo "$INPUT" | /usr/bin/jq -c --arg ts "$TS" '{
  ts: $ts,
  conv: (.conversation_id // ""),
  cmd: ((.tool_input.command // "") | if length > 200 then .[0:200] else . end),
  cwd: (.cwd // ""),
  dur_ms: (.duration // 0)
}' 2>/dev/null) || true

if [[ -n "$LINE" ]]; then
  echo "$LINE" >>"$LOGFILE" 2>/dev/null || true
fi

echo '{}'
exit 0
