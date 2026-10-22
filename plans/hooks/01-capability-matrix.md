# 01 Capability matrix

Citations: `[cc <heading>]` = research/claude-code.md, `[cx §n]` = codex.md, `[oc §n]` = opencode.md. "U" = unsupported (planning must fail or, with explicit `onUnsupported: skip`, omit with a note). "unverified" = stated by research as inference or issue report only; the pilot must test it before the cell is relied on.

## 1. Canonical event vocabulary (v1)

Names are neutral, dotted, harness-free. The v1 set is the intersection that matters across clients plus events with two-client support. Client-only events (Claude `Notification`, `FileChanged`, `WorktreeCreate`, ...; Codex `Interrupt`) are not canonical in v1.

| Canonical event | Claude Code | Codex | OpenCode (v2 API) |
| --- | --- | --- | --- |
| `tool.before` (PILOT) | `PreToolUse` [cc Hook Event Names] | `PreToolUse` [cx §2] | `tool.hook("execute.before")` [ocv2 §2] |
| `tool.after` outcome `success` | `PostToolUse` | `PostToolUse` | `tool.hook("execute.after")` with `status: "completed"` [ocv2 §2] |
| `tool.after` outcome `failure` | `PostToolUseFailure` | U (no failure event listed) | `execute.after` with `status: "error"` [ocv2 §2] |
| `tool.after` outcome `any` | both post events | `PostToolUse` only (failure coverage unverified) | `execute.after` (both statuses) |
| `prompt.submit` | `UserPromptSubmit` | `UserPromptSubmit` | `session.hook("prompt")` [ocv2 §2] |
| `session.start` | `SessionStart` | `SessionStart` | `ctx.event.subscribe` -> `session.created` (observe only; #44788 retest) |
| `session.end` | `SessionEnd` | `SessionEnd` [cx §2] | U (no session-end hook in v2 inventory) |
| `turn.end` | `Stop` | `Stop` | U (no blocking Stop hook in v2; observe via events only) [ocv2 §4] |
| `permission.request` | `PermissionRequest` | `PermissionRequest` | `permission.hook("evaluate")` can set allow/ask/deny; configured deny skips it (final); not invoked for `cd` commands (#47356) [ocv2 §3] |
| `subagent.start` / `subagent.stop` | `SubagentStart` / `SubagentStop` | same [cx §2] | tool named `subagent` via `tool.hook`, plus child `session.created` events with `parentID` [ocv2 §4] |
| `compact.before` | `PreCompact` | `PreCompact` | `session.hook("compaction")` (can set `result` to skip the model call) |
| `compact.after` | `PostCompact` | `PostCompact` | `compaction` hook after / event (observe only) |

Pilot subset (phase 1): `tool.before` only. Phase 3 adds `tool.after`, `prompt.submit`, `session.start`, `turn.end`. Remaining rows land after fixtures exist.

## 2. Handler types

| Handler | Claude Code | Codex | OpenCode | v1 canonical |
| --- | --- | --- | --- | --- |
| `command` (process, JSON on stdin) | yes; shell form or exec form via `args` [cc Configuration Schema] | yes; `command` string only (shell) [cx §4] | none natively; plugin code spawns process [oc §7] | YES (only type) |
| `http` | yes | U | U | deferred |
| `mcp_tool` | yes | yes (not SessionEnd) | U | deferred |
| `prompt` | yes | parsed but skipped [cx §4] | U | deferred (explicitly U on Codex) |
| `agent` | yes (experimental) | parsed but skipped | U | deferred |
| `async` flag | yes (`async`, `asyncRewake`) | yes, command only; cannot block/modify [cx §4] | n/a | deferred |

Codex has no exec form, so the canonical handler is a single resolved command line that the profile renders per client (`command` string for Codex, `command`+`args` for Claude optional). The runner (02, section 6) removes quoting hazards by being the only command.

## 3. Effects per event and client

Legend: B = can block/deny; M = can rewrite tool input or output; C = can inject context; O = observe only; U = unsupported.

| Canonical event | Claude Code | Codex | OpenCode |
| --- | --- | --- | --- |
| `tool.before` | B (`permissionDecision` deny, exit 2); M (`updatedInput`); ask/defer exist [cc Output/Exit-Code Contract] | B (deny, legacy block, exit 2); M (`updatedInput`, string `command` for Bash/apply_patch); `ask` U [cx §5] | B (throw in `execute.before`, fails that call only); M (assign `event.input`) [ocv2 §3]; caveats: `event.tool` is the model-facing name; no resolved identity for MCP tools (#56820), permission rules see rewritten command (#35882), may not cover subagent/MCP paths (inference) |
| `tool.after` | M (`updatedToolOutput`); C; block-feedback | feedback via `decision: block` (replaces result, cannot undo effects); C; `updatedMCPToolOutput` U [cx §5] | M (edit `event.result` / `event.error`) [ocv2 §3] |
| `prompt.submit` | B; C (stdout/`additionalContext`) | B (exit 2); C | M (`prompt` mutable: text, files, agents); block: unverified |
| `session.start` | C | C | O |
| `turn.end` | B (`decision: block` continues) | B (continues turn with reason as new prompt) | O |
| `permission.request` | B/allow | B/allow (`decision.behavior`) | U |
| `compact.*` | not detailed in research; treat C/O unverified | not detailed | before: C (append context) / O after |

Canonical effect names used in HOOK.yaml (02): `observe`, `deny`, `rewrite-input`, `rewrite-output`, `add-context`, `continue-turn`. The planner rejects a hook whose declared effects are not supported by the event on a selected client (cells marked O or U above).

Fail behaviour: Claude `onFailure: block` can fail closed [cc Output/Exit-Code Contract]; Codex "errors, timeouts, malformed output generally fail the hook and do not block" [cx §5]; PreToolUse `continue`/`stopReason` mark the hook failed and the tool still runs [cx §5]. Consequence: fail-closed is implemented in the runner (handler error -> deny exit code), not by client flags, and the runner crash case on Codex stays fail-open (documented limit).

## 4. Matchers and selectors

| Aspect | Claude Code | Codex | OpenCode |
| --- | --- | --- | --- |
| Tool matcher | tool name; `\|` alternation; else JS regex; `mcp__<server>__<tool>` [cc Matcher Patterns] | regex; `*`/empty = all; `apply_patch` also matches `Edit`/`Write`; shell matches `Bash`; MCP `mcp__server__tool` [cx §2] | none; plugin code compares `input.tool` (`read`, `edit`, `bash`) [oc §5] |
| Extra filter | `if` permission-rule filter, tool events only | none | none |
| Non-tool matchers (source, trigger, agent type) | yes | yes | n/a |

Canonical v1 selector: `all` or a list of tool ids (`client:<op>` from the existing agent vocabulary, or `mcp:<server>.<operation>`). Rendering uses a profile `$map`, exactly as the agent `tools` field does in `src/harnesses/claude-code.yaml`. `if` filters, regexes and non-tool matchers are not canonical in v1. Tool-name mapping for OpenCode and the Codex `apply_patch` aliasing need fixtures in the pilot (unverified).

## 5. Scopes and locations

| Scope | Claude Code | Codex | OpenCode |
| --- | --- | --- | --- |
| project (shared) | `.claude/settings.json` | `<repo>/.codex/hooks.json` or `.codex/config.toml` (loaded only if the project `.codex/` layer is trusted) [cx §3] | `.opencode/plugins/<name>.ts` [oc §2] |
| project (private) | `.claude/settings.local.json` (not used by installer) | U | U |
| global | `~/.claude/settings.json` | `~/.codex/hooks.json` or `config.toml` | `~/.config/opencode/plugins/<name>.ts` (global config dir) |
| managed/org | managed policy settings (not touched) | `requirements.toml` `[hooks]` (not touched) | managed files/MDM (not touched) |
| plugin-bundled | `hooks/hooks.json` | `hooks/hooks.json` / `plugin.json` | npm `plugin` entry |

Merge semantics: Claude merges all scopes [cc Key Decision Rules]; Codex merges all sources and warns when one layer has both `hooks.json` and `[hooks]` [cx §3]; OpenCode runs all plugin hooks in sequence [oc §2]. The installer therefore appends and removes only its own registrations and never replaces a file wholesale (except generated plugin files it fully owns).

Local-state caution: `~/.codex/config.toml` on the author's machine already has inline `[[hooks.SessionStart]]` tables and `~/.codex/hooks.json` is `{}` [cx §10]; writing `hooks.json` there triggers the "both sources" warning. See open question Q3 in 03.

## 6. Trust and review

| Client | Requirement |
| --- | --- |
| Claude Code | Research documents no per-hook trust review; hooks run as the user with settings. Treat as unverified; installer still prints an activation note. |
| Codex | Non-managed hooks must be reviewed in `/hooks`; trust is stored by content hash and a changed hook is skipped until re-trusted; `--dangerously-bypass-hook-trust` exists [cx §3]. Installer must NOT write `[hooks.state]` trust entries (undocumented schema, inference from local file) and must tell the user to review. Updating a hook invalidates trust by design. |
| OpenCode | Plugins auto-load at startup with no review [oc §2]. Highest-risk surface; notes must say so. |

## 7. Known limits (all clients)

- Codex hooks are "a guardrail, not a complete enforcement boundary"; hosted tools (WebSearch) are not covered [cx §2, §9]. Claude Code and OpenCode coverage of every tool path is not guaranteed (OpenCode: subagents/MCP, inference [oc §5]).
- OpenCode API generation: **v2 is the target** (user decision). v1 plugins do not run on v2; 2.x minor releases have changed plugin contracts (`providerState` -> `native` in 2.1.0); pin the tested version. Open v2 issues: #50434 (local plugin cannot import `@opencode/plugin`; generator uses no import), #47356, #44788, #51596, #56820 [ocv2 §6]. Citation key `[ocv2 §n]` = `research/opencode-v2.md`.
- OpenCode `plugin` config key is flagged deprecated in favour of `plugins`; file-based `.opencode/plugins/` avoids needing either key [oc §2].
- Codex `notify` (agent-turn-complete) is a separate single-slot mechanism that can be occupied by another tool; not canonical [cx §6]. `turn.end` uses `Stop`.
- Codex `SessionEnd` default timeout is 1 s (max 3); Claude `SessionEnd` shares a 1.5 s budget [cx §4, cc Timeouts]. Canonical `timeoutSeconds` is capped per event by profile data.
- Claude `onFailure`, `asyncRewake`, `PreModelSwitch` and similar names come from the research file and are not in the Anthropic docs excerpt available to me; do not depend on them until fixtures confirm (unverified).
