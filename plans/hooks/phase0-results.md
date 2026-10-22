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
