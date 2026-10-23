# Phase 0 results (0.3-0.6)

Date 2026-10-22. Clients: claude 2.1.287, codex-cli 0.155.1, opencode 2.1.0. All smokes ran in scratch dirs with `HOME`/`XDG_*`/`CODEX_HOME`/`CLAUDE_CONFIG_DIR` redirected; real `~/.claude`, `~/.codex`, `~/.config/opencode` were not read or written.

## 0.3 Fixtures
`tests/fixtures/hooks/{claude-code,codex,opencode-v2}.tool-before.json`. Each holds `stdin` (or `event`), `registration`, `decisionOutputs`, `sources`, `unconfirmed`. OpenCode v2 uses a content-rules skeleton, not a golden file (generated code does not exist yet).

## 0.5 Schema version (src/lib/installation.ts)
No version bump needed for an optional `merge` field, but the parser must be changed.
- Line 60 gates on `schemaVersion !== 3`; lines 102-104 rebuild each config output from an explicit field list (`path`, `format`, `section`, `entries`). Unknown keys are silently dropped on read, so `merge` must be validated and carried at 102-104 or it is lost and `groups` ownership reverts to entry merge.
- Absent `merge` means `entries` (existing states stay valid). `serialize` (line 44) spreads outputs, so the field persists; write it only for `groups`.
- Old binary + new state: any state with a hook item already fails line ~74 (`KINDS.includes`, "Malformed installed definition"), so an old binary cannot misapply group ownership.
- `entries` is passed through `dataMap` (line 103); confirm it accepts arrays of groups when `entries: Record<event, Group[]>` is added (not verified here).

## 0.6 Module format
- `tsconfig.json`: `module`/`moduleResolution` NodeNext, `package.json` `"type": "module"`, so `src/runtime/*.ts` compiles to ESM `.js` under `dist/src/runtime/` (rootDir `.`), with `.js.map` and `.d.ts` siblings (declaration and sourceMap on). `src/runtime` does not exist yet.
- Self-contained copy works if the runtime imports only sibling files with explicit `./x.js` specifiers (existing convention) and `node:` builtins. Copy only `*.js` (skip maps and d.ts).
- Caveat: a copied dir outside this package has no `"type": "module"` scope. Node 26.8.2 ran a two-file ESM `.js` dir with no package.json (module detection), but Node 20 (`engines` is `>=20`) may not. Safest: ship a one-line `package.json` `{"type":"module"}` in the runtime directory, or emit `.mjs`.

## 0.4 Smoke results
### OpenCode 2.1.0 (isolated XDG dirs, `opencode run --standalone --auto`, free built-in model, no credentials)
Verified:
- `.opencode/plugins/<id>.ts` with only `export default {id, setup}` and NO `@opencode/plugin` import loads (#50434 not hit with this shape).
- `node:child_process` and `node:fs` import inside the plugin work (`typeof spawnSync` = function).
- `ctx.tool.hook("execute.before")` throwing blocks the call: model saw `Error: blocked by probe hook`; no `execute.after` fired for the blocked call.
- Assigning `event.input = {...}` rewrites: `echo ORIGINAL` ran as `REWRITTEN` (stdout and after-event confirm). #51596 (display of pre-hook input) not inspected.
- Tool ids seen by `event.tool`: shell is **`shell`** (not `bash`), file read is **`read`**. Inputs: shell `{command}`, read `{path}` (not `file_path`). Research assumed `bash`; selector mapping must use these names (needs a profile mapping table).
- ctx keys: app, location, options, agent, aisdk, command, credential, event, experimental, generate, model, provider, integration, mcp, permission, plugin, reference, rpc, skill, storage, tool, vcs, websearch, worktree, session, shell.
Unverified: #47356 (`cd` and permission.evaluate), #56820 (MCP/alias identity), subagent and MCP tool coverage, hot-reload, a `plugins` config key. Q1 fallback (v1 template) not needed.
### Codex 0.155.1 (isolated `CODEX_HOME`, project trusted in scratch config.toml; app-server `hooks/list` over stdio, no model call)
Verified:
- `.codex/hooks.json` group JSON is accepted: `eventName preToolUse`, `handlerType command`, `matcher`, `timeoutSec` parsed; no warnings or errors.
- **Q3**: with both `.codex/hooks.json` and `.codex/config.toml` `[[hooks.PreToolUse]]` in one layer, both hooks load (merged) and `warnings` contains "loading hooks from both ...hooks.json and ...config.toml; prefer a single representation for this layer". Not an error.
- Every listed hook had `trustStatus: "untrusted"`: installed hooks are inert until the user reviews them (`/hooks`); the installer must tell the user. Project `.codex/` hooks are also disabled until the project is trusted.
Unverified: real PreToolUse stdin, deny/rewrite behavior at runtime (no Codex auth in the isolated home; copying real credentials was out of bounds), trust-hash flow.
### Claude Code 2.1.287 (isolated `CLAUDE_CONFIG_DIR`, not logged in)
Verified only: a project `.claude/settings.json` with `PreToolUse` and `SessionStart` groups loads without a settings error, and the `SessionStart` command hook fired and received stdin `{session_id, transcript_path, cwd, hook_event_name, source}`.
Unverified: `PreToolUse` firing, deny via exit 2 or `permissionDecision`, `updatedInput` rewrite, `prompt_id`/`permission_mode`/`scratchpad_dir` presence (needs an authenticated model turn, which would use real credentials; not run). Debug log showed "Found 0 total hooks in registry", which is unexplained for the configured hooks and worth re-checking in a logged-in session (not proven to be a failure).

## Live verification of the implemented events (2026-10-22)
Clients: claude 2.1.287 (real login, temp project scope), codex-cli 0.155.1 (real ChatGPT login, `-m gpt-5.6-luna`, `--dangerously-bypass-hook-trust`, temp project), opencode 2.1.0 (`run --standalone --auto`, isolated XDG/HOME). Hooks were installed with our installer into a temp project (`hook:probe-*`, one per event); the handler logged the canonical envelope (which carries the raw `native` payload) and answered per `HOOKMODE`.

| Event / effect | Claude Code | Codex | OpenCode |
|---|---|---|---|
| tool.after success, observe | confirmed (PostToolUse, `tool_response` object) | confirmed (PostToolUse, `tool_response` string) | confirmed (`execute.after`, status completed) |
| tool.after failure | confirmed (PostToolUseFailure, `error` string) | no failure event: a failing command is still PostToolUse | confirmed (status error, `error` object; a non-zero shell exit is status completed) |
| tool.after add-context | confirmed | confirmed | unsupported by design |
| tool.after rewrite-output | success confirmed with the tool's own response shape (bare string ignored); **failure ignored** | unsupported by design, not exercised | success confirmed with the result shape (bare string shows `undefined`); **assigning `event.error` breaks the tool** |
| prompt.submit observe / add-context / deny | confirmed / confirmed / confirmed (exit 2) | confirmed / confirmed / confirmed (Blocked) | observe confirmed (prompt text arrives wrapped in literal quotes from `opencode run`) |
| session.start observe / add-context | confirmed / confirmed | confirmed / confirmed | not offered |
| turn.end observe / continue-turn | confirmed / confirmed (`stop_hook_active` true on the second Stop) | confirmed / confirmed | not offered |
| permission.request observe / deny | confirmed (needs an `ask` rule to trigger in `-p`; deny message reaches the model) | **not testable**: `codex exec` never raised an approval request (tried on-request + read-only + escalation) | confirmed (`evaluate`: `action`, `resources[]`; `effect=deny` + `message` honoured) |
| subagent.start add-context / subagent.stop continue-turn | confirmed / confirmed (`agent_id`, `agent_type`) | confirmed / confirmed | not offered |

Fixes made: `effectOutcomes` profile field; `rewrite-output` limited to outcome `success` for Claude Code and OpenCode.

OpenCode #44788 retest (2.1.0): `ctx.event.subscribe` delivers events (`session.created` for a subagent's child session with `parentID` and `agent`, `session.execution.started|succeeded|failed`, `session.step.*`, `session.tool.*`). The root session's `session.created` was not delivered to a plugin (the plugin loads after it), so `session.start` still cannot be supported. Observe-only `turn.end` (execution succeeded/failed) and `subagent.start`/`subagent.stop` (child `session.created`, child execution end) are now technically possible; none are implemented.

Follow-up (same day): OpenCode `turn.end`, `subagent.start` and `subagent.stop` are now implemented observe-only from those events (root sessions end turns; a child `session.created` starts a subagent and its execution end stops it). Live check through our generated plugins (opencode run, isolated XDG): `subagent.start` envelope `agentType: general`, `subagent.stop` after the child's result, `turn.end` once for the root and never for the child. `session.start` stays unsupported.

## Live verification of session.end and compact.* (2026-10-22)
- Claude Code 2.1.287 (`claude -p`, then `claude -p /compact --continue`, temp project): `SessionEnd` `reason: other`; `PreCompact` and `PostCompact` `trigger: manual` (`PostCompact` also has `compact_summary`). A `PreCompact` `hookSpecificOutput.additionalContext` did not appear in the compact summary: add-context is not offered.
- Codex 0.155.1: the installed `SessionEnd`, `PreCompact`, `PostCompact` hooks (and a manually added `SessionStart` and `Stop`) fired nothing under `codex exec --dangerously-bypass-hook-trust` with the temp project passed as trusted via `-c`; the setup, not the events, is the likely cause. Unconfirmed.
- OpenCode 2.1.0 (isolated XDG/HOME): `session.compaction.started` data `{sessionID, reason: "manual", inputID}` reached our generated plugin; `session.compaction.ended` was not seen. No `session.end` exists (only `session.deleted`/`session.archived`).

## Live verification of the allow effect (2026-10-22, ADR-0015)
- Claude Code 2.1.287, `claude -p` with `permissions.ask: ["Bash(echo *)"]` in a temp project: no hooks: the Bash call is blocked; allow hook: it runs; deny hook alone: denied with the hook's message; allow + deny hooks (registered in that order): it **ran**. Deny does not beat allow natively, so Claude Code declares no `denyPrecedence`.
- OpenCode 2.1.0 (isolated XDG/HOME, `opencode run` without `--auto`): with `{"permission": {"*": "ask"}}`: no hooks: the call is rejected; allow hook: it runs; allow + deny plugins: denied (`permission.rejected`, message from the deny hook). Without the ask rule the call runs anyway (default policy allows `echo`), so that run proves nothing.
- Codex: not attempted beyond the earlier finding that `PermissionRequest` is never raised by `codex exec`.

## Live verification of the bundled hook and retries (2026-10-23)
- `block-dotenv-reads` installed with `ai-dev-tooling install --bundled hook:block-dotenv-reads --harness <h> --scope project` into temp projects. The rendered Claude Code and Codex registrations, run with a native PreToolUse payload, deny `cat .env` and allow `cat .env.example`; the generated OpenCode plugin does the same through `execute.before`.
- Live, with a real `.env`: Claude Code (`claude -p`, haiku) reported BLOCKED with the hook's reason; OpenCode (`opencode run`) failed the shell call with `Blocked: .env may hold secrets...`.
- Codex 0.155.1: `codex exec` could not run at all: the account rejects the configured default model and `gpt-5.5` and `gpt-5-codex` ("not supported when using Codex with a ChatGPT account"). Codex hook behaviour (bundled hook, `session.end`, `compact.*`, `allow`) stays unconfirmed live; it needs an account or model Codex accepts.
- Not retried: OpenCode `session.compaction.ended` (needs a forced compaction) and Claude Code `allow` with a tool-specific selector.

