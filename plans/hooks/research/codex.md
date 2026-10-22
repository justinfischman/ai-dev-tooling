# Codex CLI hooks research (as of 2026-10-20)

Sources: H = https://developers.openai.com/codex/hooks (md: .../hooks.md); A = https://developers.openai.com/codex/config-advanced.md; R = https://developers.openai.com/codex/config-reference.md; G = https://developers.openai.com/codex/guides/agents-md.md; P = https://developers.openai.com/plugins/build/plugins.md; S = https://github.com/openai/codex/tree/main/codex-rs/hooks/schema/generated (linked from H, not fetched). L = local inspection (codex-cli 0.155.1). Fetched with curl because WebSearch/WebFetch were not available via ToolSearch; context7 not used.

## 1. Native hooks exist (H)
Stable, enabled by default. `codex features list` shows `hooks stable true`, `plugin_hooks removed false` (L). Disable with `[features] hooks = false`; `codex_hooks` is a deprecated alias (H, R).

## 2. Events (H)
- Turn: PreToolUse, PermissionRequest, PostToolUse, PreCompact, PostCompact, UserPromptSubmit, SubagentStop, Stop
- Interrupt (main thread only)
- SessionStart, SubagentStart
- SessionEnd (main thread only; runs on archive/delete/normal close/30 min idle; always synchronous)

Matcher (regex; `*`, empty or omitted = all) filters: tool name (PreToolUse, PostToolUse, PermissionRequest), trigger `manual|auto` (Pre/PostCompact), source `startup|resume|clear|compact|fork` (SessionStart), agent_type (SubagentStart/Stop), reason `other` (SessionEnd). UserPromptSubmit, Stop, Interrupt ignore matcher. `apply_patch` also matches `Edit`/`Write`; shell matches `Bash`; MCP tools `mcp__server__tool` (H).
Tool coverage: shell, unified exec, apply_patch, MCP, other local function tools. Hosted tools (WebSearch) are NOT covered. H calls tool hooks "a guardrail, not a complete enforcement boundary".

## 3. Config locations (H, A)
- `~/.codex/hooks.json`, `~/.codex/config.toml`, `<repo>/.codex/hooks.json`, `<repo>/.codex/config.toml`. All sources are loaded and merged, never replaced; a layer with both hooks.json and `[hooks]` merges with a warning.
- Project-local hooks load only when the project `.codex/` layer is trusted; user hooks are independent of project trust.
- Plugin-bundled hooks: `hooks/hooks.json` in the plugin root, or `hooks` in `.codex-plugin/plugin.json` (path, array, or inline object); env `PLUGIN_ROOT`, `PLUGIN_DATA`, plus `CLAUDE_PLUGIN_ROOT/DATA` for compatibility (H, P).
- Managed: `requirements.toml` `[hooks]` with `managed_dir`/`windows_managed_dir`; `allow_managed_hooks_only = true` skips user/project/session/plugin hooks (H, R).
- Trust: non-managed hooks must be reviewed via `/hooks`; trust is recorded by hash and changed hooks are skipped until re-trusted. `--dangerously-bypass-hook-trust` bypasses for one invocation (H). L: trust is stored in config.toml as `[hooks.state."<file>:<event>:<i>:<j>"] trusted_hash = "sha256:..."`; the schema of those state tables is not documented in H (inference from L).

## 4. Schema (H)
JSON (`hooks.json`): `{"description"?, "hooks": {"<Event>": [{"matcher"?, "hooks": [handler...]}]}}`. TOML equivalent: `[[hooks.<Event>]] matcher=...` plus `[[hooks.<Event>.hooks]]`.
Handler fields: `type` = `command` | `mcp_tool` (`prompt` and `agent` parsed but skipped); `command`; `commandWindows`/`command_windows`; `timeout` (seconds, default 600; SessionEnd/Interrupt default 1, max 3); `statusMessage`; `async` (command only; cannot block/modify; max 8 concurrent; SessionEnd always sync); `additionalContextLimit` (default 2500 tokens, 0 = unlimited; overflow spills to `<temp>/hook_outputs/<session>/<uuid>.txt`).
`mcp_tool` handler: `server`, `tool`, `input` with `${dotted.field}` templates from the event; uses an existing MCP connection; errors/missing server do not block; unsupported for SessionEnd. Commands run with session cwd; same-event matching hooks run concurrently (H).

## 5. stdin / output / exit codes (H)
- stdin: one JSON object. Common: `session_id`, `transcript_path` (format unstable), `cwd`, `hook_event_name`, `model`, `permission_mode` (most events), `turn_id` (turn events). Event extras: SessionStart `source`; Pre/PostToolUse `tool_name`, `tool_use_id`, `tool_input` (Bash/apply_patch use `.command`), Post adds `tool_response`; PermissionRequest `tool_name`, `tool_input`; UserPromptSubmit `prompt`; Stop `stop_hook_active`, `last_assistant_message`; SubagentStart/Stop `agent_id`, `agent_type` (+ `agent_transcript_path`, `stop_hook_active`, `last_assistant_message` on Stop); Pre/PostCompact `trigger`; SessionEnd `reason`.
- Exit 0 with no output = success. Exit 2 + stderr = block (PreToolUse, PostToolUse feedback, UserPromptSubmit, Stop/SubagentStop continuation reason).
- Common JSON: `continue`, `stopReason`, `systemMessage`, `suppressOutput` (parsed, not implemented). For PreToolUse/PermissionRequest, `continue`/`stopReason`/`suppressOutput` mark the hook failed and the tool still runs.
- PreToolUse: `hookSpecificOutput.permissionDecision: "deny"` + `permissionDecisionReason`; legacy `{"decision":"block","reason"}`; `permissionDecision:"allow"` + `updatedInput` rewrites input (Bash/apply_patch need string `command`); `ask` unsupported. Plain stdout ignored.
- PermissionRequest: `hookSpecificOutput.decision.behavior` = `allow`|`deny` (+`message`); any deny wins; `updatedInput` etc. fail closed.
- PostToolUse: `decision:"block"` replaces the tool result with feedback (cannot undo side effects); `additionalContext`; `updatedMCPToolOutput` unsupported.
- SessionStart/UserPromptSubmit/SubagentStart: plain stdout becomes developer context; JSON `hookSpecificOutput.additionalContext` also works. Stop/SubagentStop require JSON on exit 0; `decision:"block"` + `reason` continues the turn with reason as a new prompt.
- Errors, timeouts, malformed output generally fail the hook and do not block (H, managed-hooks section).

## 6. notify (A, R)
Top-level `notify = ["cmd", "arg"...]` in `~/.codex/config.toml` (`array<string>`). Only event: `agent-turn-complete`. Codex appends ONE JSON string as the last argv argument (not stdin): `type`, `thread-id`, `turn-id`, `cwd`, `input-messages`, `last-assistant-message`. Ignored (with startup warning) in project-local `.codex/config.toml`; must be user-level. Related built-ins: `tui.notifications`, `tui.notification_method` (auto|osc9|bel), `tui.notification_condition` (unfocused|always). L: this machine uses `notify` for the Computer Use client with arg `turn-ended`, so notify can be occupied by another tool (only one command allowed).

## 7. AGENTS.md (G, R)
Instruction files, not hooks. Order: `~/.codex/AGENTS.override.md` else `AGENTS.md` (first non-empty), then per-directory from project root to cwd (`AGENTS.override.md`, `AGENTS.md`, `project_doc_fallback_filenames`), one per dir, concatenated; cap `project_doc_max_bytes` (32 KiB). Usable as a soft substitute for hooks (no enforcement).

## 8. Plugin / extension mechanism (P, H, R)
Plugins: root `plugin.json` (portable) or `.codex-plugin/plugin.json` (compat) with `skills/`, `.mcp.json`, `hooks/hooks.json`, apps. Enabled via `[plugins."name@marketplace"] enabled` and `[marketplaces.*]` in config.toml; CLI `codex plugin`. Plugin hooks follow the same trust review. MCP servers (`[mcp_servers.*]`) and `mcp_tool` hooks are the other extension route. Also relevant: `codex app-server` and `codex exec` for programmatic wrapping (A/H nav; not read in detail).

## 9. Workarounds / limits
- Not covered by hooks: hosted tools such as WebSearch; some specialized tool paths can opt out; SessionEnd matcher only `other`; `prompt`/`agent` handler types skipped; PreToolUse cannot "ask".
- Notify-only needs: use `notify` (turn-complete) or `Stop` hook (can also continue the turn).
- Enforcement beyond hooks: sandbox/approval policy, `requirements.toml` managed hooks, rules (docs: Rules page, not read), MCP wrapper servers.
- Inference: because `command` is a shell string and receives JSON on stdin, a harness-agnostic installer can reuse Claude-style command scripts, mapping event names 1:1 for PreToolUse/PostToolUse/UserPromptSubmit/Stop/SessionStart/SubagentStart/SubagentStop/PreCompact (Claude-compatible names; Codex adds PermissionRequest, PostCompact, Interrupt, SessionEnd with its own limits). Output fields differ in what is supported; verify against schemas in S.

## 10. Local state (L, no secrets printed)
`~/.codex` exists; `config.toml` has `notify`, inline `[[hooks.SessionStart]]` (matcher `startup|resume|clear|compact`) and `[[hooks.SubagentStart]]` (matcher `*`) tables, `[hooks.state.*]` trust hashes, `[plugins.*@openai-bundled|openai-primary-runtime]`. `~/.codex/hooks.json` contains `{}`; `~/.codex/hooks/` is empty; `~/.codex/AGENTS.md` is 4 bytes; `~/.codex/agents/*.toml` holds subagent defs.
Gaps: generated JSON schemas (S) not fetched; Rules page and app-server docs not read.
