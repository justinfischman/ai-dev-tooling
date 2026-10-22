# OpenCode hooks research (as of 2026-10-20)

Method note: WebSearch/WebFetch/context7 were not loadable (ToolSearch found no such deferred tools); sources were fetched with curl (official docs, JSON schema, GitHub API/raw) and by unpacking the npm packages. Labels: [FACT] = from the cited source, [INFERENCE] = my reading.

## 1. Two plugin generations coexist
- [FACT] Repo moved to https://github.com/anomalyco/opencode (sst/opencode redirects). Latest release v1.19.3 (2026-10-16): https://github.com/anomalyco/opencode/releases ; npm `@opencode-ai/plugin` latest = 1.19.3 (`npm view @opencode-ai/plugin`).
- [FACT] "OpenCode v2" is announced in the docs banner (https://opencode.ai/docs/plugins/) and a new package `@opencode/plugin` 2.1.0 is `latest` on npm (`npm view @opencode/plugin`). Its README: "Authoring interfaces and runtime loader support for OpenCode V2 plugins" https://github.com/anomalyco/opencode/blob/dev/packages/plugin/README.md
- [FACT] The official docs page (last updated Oct 19, 2026) still documents the v1 API (`@opencode-ai/plugin`, `tool.execute.before`, etc.): https://opencode.ai/docs/plugins/
- [INFERENCE] Target v1 (documented, stable, in 1.19.x) for now; v2 is a different, hook-registration API and is not a drop-in. Whether v1 plugins still load under a v2 runtime is unverified.

## 2. Plugin loading (v1, documented)
Source: https://opencode.ai/docs/plugins/
- [FACT] Local files (JS/TS, auto-loaded at startup): `.opencode/plugins/` (project) and `~/.config/opencode/plugins/` (global). Docs use plural `plugins/`; config docs say singular names (`plugin/`) remain supported for back-compat: https://opencode.ai/docs/config/
- [FACT] npm: `opencode.json` -> `"plugin": ["opencode-helicone-session", "@my-org/custom-plugin"]`; scoped packages OK. Installed with Bun at startup, cached in `~/.cache/opencode/node_modules/`.
- [FACT] Load order (all hooks run in sequence): global config, project config, global plugin dir, project plugin dir. Identical npm name+version loaded once; a local plugin and npm plugin with similar names both load.
- [FACT] Local plugin deps: put `package.json` in the config dir (e.g. `.opencode/package.json`); opencode runs `bun install` at startup.
- [FACT] Options tuple form: schema allows `"plugin": [ "name", ["name", {options}] ]` (and the key is marked deprecated), plus a newer `"plugins"` array whose entries are a string or `{package, options}` ("Ordered plugin enablement directives and external package declarations"): https://opencode.ai/config.json . `Plugin = (input, options?) => Promise<Hooks>` in `@opencode-ai/plugin@1.19.3` dist/index.d.ts.
- [INFERENCE] `plugin` (deprecated flag) vs `plugins` indicates a migration to the v2 key; keep using `plugin` for v1 docs-conformant setups, check `plugins` when targeting v2.

## 3. Plugin shape (v1)
Source: docs above + `@opencode-ai/plugin@1.19.3` dist/index.d.ts (npm tarball).
- Module exports one or more async functions (or `PluginModule {id?, server}`) receiving `{client, project, directory, worktree, serverUrl, $ (Bun shell), experimental_workspace}` and returning a `Hooks` object. Types: `import type { Plugin } from "@opencode-ai/plugin"`.
- Logging: use `client.app.log({body:{service,level,message,extra}})` rather than console.log.

## 4. Hook names (v1 `Hooks` interface, 1.19.3)
All are `(input, output) => Promise<void>`; mutate `output` to modify; throw to block.
| Hook | Input -> mutable output | Use |
|---|---|---|
| `event` | `{event}` (no output) | observe bus events (below) |
| `config` | Config | mutate config at load |
| `tool` | `{name: ToolDefinition}` | add custom tools (`tool()` helper, zod args); same name as builtin overrides builtin |
| `auth`, `provider` | AuthHook/ProviderHook | custom auth/models |
| `chat.message` | `{sessionID, agent?, model?, messageID?, variant?}` -> `{message: UserMessage, parts}` | modify incoming user message/parts |
| `chat.params` | -> `{temperature, topP, topK, maxOutputTokens, options}` | LLM params |
| `chat.headers` | -> `{headers}` | request headers |
| `permission.ask` | `Permission` -> `{status: "ask"|"deny"|"allow"}` | override permission decision (see caveat) |
| `command.execute.before` | `{command, sessionID, arguments}` -> `{parts}` | slash command pre-processing |
| `tool.execute.before` | `{tool, sessionID, callID}` -> `{args}` | block (throw) or rewrite args |
| `tool.execute.after` | `{tool, sessionID, callID, args}` -> `{title, output, metadata}` | rewrite result |
| `shell.env` | `{cwd, sessionID?, callID?}` -> `{env}` | inject env into shells |
| `tool.definition` | `{toolID}` -> `{description, parameters}` | edit tool schema sent to LLM |
| `experimental.chat.messages.transform` / `experimental.chat.system.transform` | messages / system[] | rewrite prompt context |
| `experimental.session.compacting` | -> `{context[], prompt?}` | append to or replace compaction prompt |
| `experimental.compaction.autocontinue` | -> `{enabled}` | skip auto "continue" |
| `experimental.text.complete`, `experimental.provider.small_model` | | text/small-model tweaks |
| `dispose` | | cleanup |
- Event names (for `event` hook), documented: command.executed; file.edited; file.watcher.updated; installation.updated; lsp.client.diagnostics; lsp.updated; message.part.removed/updated; message.removed/updated; permission.asked/replied (docs list; note `permission.updated` older name unverified); server.connected; session.created/compacted/deleted/diff/error/idle/status/updated; shell.env; tool.execute.after/before; tui.prompt.append; tui.command.execute; tui.toast.show. https://opencode.ai/docs/plugins/#events

## 5. Blocking and modifying
- [FACT] Block a tool call: `throw new Error(...)` in `tool.execute.before` (docs .env example: `input.tool === "read" && output.args.filePath.includes(".env")`). Modify: assign to `output.args.*` (docs example escapes `output.args.command` for bash). https://opencode.ai/docs/plugins/
- [FACT] Modify results: `tool.execute.after` output `{title, output, metadata}`; messages via `chat.message` `output.parts`; env via `shell.env`.
- Declarative alternative (not a hook): `permission` config with allow/ask/deny and last-match-wins patterns, per-tool (`read, edit, bash, task, skill, webfetch, external_directory, doom_loop...`), per-agent overrides; default denies `*.env` reads. https://opencode.ai/docs/permissions/
- Caveats from issues (state as reported, not independently reproduced):
  - `permission.ask` was declared but never invoked ("dead code") - issue #47674 closed 2026-10-14, fix PR #47675 closed without merge; unclear if fixed in 1.19.3 -> do not rely on it; use `tool.execute.before` throw or `permission` config. https://github.com/anomalyco/opencode/issues/47674
  - Permission rules evaluate against the rewritten command after `tool.execute.before` (open #35882); `tool.execute.before` lacks resolved tool identity (open #56820, e.g. MCP tools); no native `skip` field (closed #52837). https://github.com/anomalyco/opencode/issues/35882 , /56820 , /52837
  - [INFERENCE] Guards on `tool.execute.before` may not cover every tool path (subagents/MCP); pair with `permission` config for defense in depth.

## 6. Config locations and scopes
Source: https://opencode.ai/docs/config/
- Precedence (later wins, files merged not replaced): remote `.well-known/opencode` -> global `~/.config/opencode/opencode.json` -> `OPENCODE_CONFIG` file -> project `opencode.json` (searched up to nearest git dir) -> `.opencode` dirs (agents, commands, plugins) -> `OPENCODE_CONFIG_CONTENT` -> managed files (macOS `/Library/Application Support/opencode/`) -> macOS MDM `.mobileconfig` (`ai.opencode.managed`, not overridable).
- `OPENCODE_CONFIG_DIR` adds a custom config dir (agents/commands/plugins). TUI settings live in separate `tui.json`.

## 7. Shell-command hook equivalents
- [FACT] No Claude-Code-style `hooks` key (event -> shell command) appears in the current config schema (properties list from https://opencode.ai/config.json; `experimental` only has policies/portable_shell_scanner etc.).
- [INFERENCE] Equivalent = a small plugin that shells out with Bun `$` inside `event`/`tool.execute.*` handlers (docs notification example runs `osascript` on `session.idle`) and `throw`s on non-zero exit to block. v2 adds `ctx.shell.hook("create.before", ...)` to edit command/env/cwd before spawn.
- v1 `shell.env` injects env vars for AI-tool and user shells (docs).

## 8. v2 API summary (npm `@opencode/plugin@2.1.0`, dev README)
Sources: https://github.com/anomalyco/opencode/blob/dev/packages/plugin/src/README.md and unpacked dist/promise/*.d.ts
- `export default Plugin.define({ id, setup: async (ctx) => {...} })`; setup registers hooks imperatively and may return a cleanup fn; options via `ctx.options`. `Registration.dispose()` removes early.
- Transform hooks (edit stateful domains, sync editors): `ctx.{agent,command,integration,mcp,model,provider,reference,skill,tool,vcs,websearch}.transform`, plus `.reload()`.
- Runtime hooks: `ctx.tool.hook("execute.before"|"execute.after", cb)` (before: mutable `tool`, `input`; after: `status` completed/error with mutable `result`/`error`); `ctx.permission.hook("evaluate", cb)` (mutable `effect`, `message`) and `ctx.permission.assert`; `ctx.shell.hook("create.before")`; `ctx.session.hook(...)` names: prompt, context, compaction, generate, title, model.request, http.request, http.response, retry, experimental.ws.*; `ctx.aisdk.hook("sdk"|"language")`; `ctx.event.subscribe`.
- [INFERENCE] Block in v2 by setting `effect: "deny"` in `permission.evaluate` (type shows `effect: Permission.Effect`) or throwing a `Tool.Error` in `tool.execute.before` - not verified by running. Open issue: v2 rewrite in `tool.execute.before` shows pre-hook input in chat (#51596).
- Packaging: declare `effect ^4` as peerDependency, never bundle it (packages/plugin README).

## 9. Example project inspected
/Users/justinfischman/Documents/career/job-search/aivc/intake-triage-agent
- `opencode.json` has only an `mcp.servers` block (bash via `npx bash-mcp`, codebase-memory-mcp disabled, context7, filesystem with `{env:FILESYSTEM_ROOT}`); no `plugin`, `permission`, or `$schema` key. [INFERENCE] `mcp.servers` nesting differs from docs' top-level `mcp.<name>` shape (schema `mcp` property); not verified, likely generated by this repo's installer.
- `.opencode/` contains `agents/ definitions/ rule-capsules/ rules/ skills/` (generated by ai-dev-tooling); no `plugins/` dir and no `package.json`, so no hooks configured today.
- [INFERENCE] A harness profile for OpenCode would write hooks as generated `.opencode/plugins/<name>.ts` (or an npm package listed in `plugin`), mapping canonical events to: PreToolUse -> `tool.execute.before` (throw=block, mutate args), PostToolUse -> `tool.execute.after`, SessionStart/Stop/Idle -> `event` (`session.created`/`session.idle`), UserPromptSubmit -> `chat.message`, PreCompact -> `experimental.session.compacting`, permission -> `permission` config (not `permission.ask`).
