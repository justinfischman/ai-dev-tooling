# OpenCode v2 plugin API deep dive (as of 2026-10-20)

Labels: [FACT] verified in cited source; [INFERENCE] my reading. Sources: DOCS = https://opencode.ai/v2/docs/ (V1 docs at opencode.ai/docs are NOT authoritative for v2; the repo's own agent skill says so: packages/core/src/plugin/skill/opencode.md). REPO = https://github.com/anomalyco/opencode (dev @ e9ac459, 2026-10-20). PKG = `@opencode/plugin@2.1.0` (npm tarball dist/promise/*.d.ts). Supersedes the "v2 summary" and "not verified" items in opencode.md.

## 1. Runtime versions, v1 vs v2, coexistence
- [FACT] V2 ships as CLI `@opencode/cli` 2.1.0 (npm `latest`, published 2026-10-20), `curl https://opencode.ai/v2/install`, `brew install anomalyco/tap/opencode-v2`; mise >= 2026.10.9 gets v2, older mise installs v1. https://opencode.ai/v2/docs/ ; `npm view @opencode/cli`.
- [FACT] V1 line continues: `opencode-ai` npm latest 1.19.3 (2026-10-16); GitHub releases still v1.x. https://github.com/anomalyco/opencode/releases . CHANGELOG.md in repo is "Release notes for OpenCode V2" (v2.0.26 -> v2.1.0, 2026-10-08..10-20).
- [FACT] Both use the `opencode` command and "are no longer installed side by side by default"; the v2 installer replaces the v1 binary. Same config locations. https://opencode.ai/v2/docs/migrate-v1/
- [FACT] Plugin API is an intentional breaking change: "V1 plugin implementations do not run in V2" (https://opencode.ai/v2/docs/build/plugins/migrate-v1/). Loader requires `export default { id: string, setup|effect: function }` (packages/core/src/plugin/module.ts, `Module` schema); bare-function V1 exports fail with "Plugin must export a default definition with an id and an effect or setup function."
- [FACT] No v1 deprecation/removal timeline is announced anywhere I could find (migration guide, install docs, CHANGELOG, README). The only dated statement: "Remove the V1 implementation after your support window ends" (author's own window). Open request for a v1 compatibility layer: #48138 https://github.com/anomalyco/opencode/issues/48138
- [FACT] One runtime loads exactly one API. A single package can serve both runtimes via one default export object: `{...Plugin.define({id, setup}), async server(){ return {v1 hooks} }}`; v1 calls `server()`, v2 reads `id`+`setup()` and ignores `server()`. V1 object-entrypoint support requires OpenCode >= 1.18.29 (released 2026-09-04; release list above). https://opencode.ai/v2/docs/build/plugins/ "Support V1". The two hook sets are not translated.

## 2. Full v2 surface (Promise API)
Entry: `import { Plugin } from "@opencode/plugin"`; `Plugin.define(p)` is the identity function (`return plugin`) [FACT packages/plugin/src/promise/plugin.ts]. Shape: `{ id: string; setup(ctx: Context): Promise<Cleanup|void>|Cleanup|void }`, Cleanup = `() => Promise<void>|void`. Effect twin: `@opencode/plugin/effect` (`effect(ctx)`), `/tui`, `/rpc`.
`ctx` namespaces [FACT promise/plugin.ts]: `app` (version), `location` (directory, project), `options`, `agent`, `aisdk`, `command`, `credential{activate}`, `event`, `experimental.terminal`, `integration`, `mcp`, `model`, `generate`, `permission`, `plugin{list}`, `provider`, `reference`, `rpc`, `session`, `shell`, `skill`, `storage`, `tool`, `vcs`, `websearch`, `worktree`.
Registration primitives [FACT promise/registration.ts]:
- `hook(name, cb(event) => void|Promise<void>) => Promise<{dispose}>` ; session/aisdk hooks accept 3rd arg `{providerID?}` (not for `prompt`). All hooks take ONE mutable event object (no input/output split); run in registration order across plugins; later see earlier edits.
- `transform(cb(editor) => void)` synchronous, replayable; `reload()` re-runs. Domains with transform/reload: agent, command, integration, mcp, model, provider, reference, skill, tool, vcs, websearch (worktree per docs).
Hook inventory (event fields; `readonly` = not editable) [FACT PKG dist/promise/{tool,permission,shell,session}.d.ts]:
| Hook | Event |
|---|---|
| `tool.hook("execute.before")` | `tool: string` (mutable), readonly sessionID, agent, messageID, id (CallID), `input: unknown` (mutable) |
| `tool.hook("execute.after")` | readonly tool, sessionID, agent, messageID, id, input, plus `{status:"completed", result: Tool.Result}` or `{status:"error", error: Tool.Error}` (result/error mutable) |
| `permission.hook("evaluate")` | readonly sessionID, agent?, action, resources[], metadata?, source?; mutable `effect: "allow"|"ask"|"deny"`, `message?` |
| `shell.hook("create.before")` | mutable command, cwd, timeout, shell, env |
| `session.hook("prompt")` | readonly sessionID, messageID; mutable `prompt` (text, files, agents, skills), `metadata?`, `delivery` ("steer"|"queue") |
| `session.hook("context")` | readonly sessionID, model, agent; mutable `system: SystemPart[]`, `messages`, `options`, `tools` (Record name -> {description,input}); agent loop only |
| `session.hook("compaction")` | same as context + `result?: {summary, native?, metadata?, tokens?}` (set to skip the model call) |
| `session.hook("generate")` / `("title")` | context-like; title has `result?: string`, no tools |
| `session.hook("model.request")` | kind, headers, baseURL? |
| `session.hook("http.request")` / `("http.response")` | native Request/Response (body one-shot), kind |
| `session.hook("retry")` | error{type,message,status?}, attempt, `decision: {retry:false}|{retry:true,delay}` |
| `session.hook("experimental.ws.handshake"/"send"/"receive")` | url/headers/frame (experimental, may change) |
| `aisdk.hook("sdk"/"language")` | package/options/sdk ; model/language |
`event.subscribe({signal}) => AsyncIterable<OpenCodeEvent>` (read-only stream). Other APIs: session CRUD/prompt/generate/command/compact/synthetic/interrupt/wait/update(permissions), `permission.assert/list/get/reply`, `storage.get/set/remove/scan`, `generate.text`, `rpc`. Sources: https://opencode.ai/v2/docs/build/plugins/ (Hooks, Sessions, Permissions, Shell, Tools, Events, Storage).
Note: docs still show `providerState` in compaction result; 2.1.0 renamed it to `native` (CHANGELOG v2.1.0 breaking-changes table). Plugin contracts changed in a minor release.

## 3. Mechanisms (verified against core source)
- Block a tool call: throw (sync or async) in `tool.hook("execute.before")`. [FACT] The Promise adapter maps rejection to `Tool.Error` (a `Tool.Error` is passed through, other errors become `new Tool.Error({message})`), failing that call only (packages/plugin/src/promise/adapter.ts:638-642; core/src/plugin/hooks.ts comment "Only tool execute.before may fail: a Tool.Error rejects the call before it runs"). The error is returned to the model as the tool failure and the loop continues (docs for assert: deny "rejects with a Tool.Error ... so the model sees it and continues"). Throwing in other hooks is not a typed rejection path (`NoFailures` in hooks.ts; prompt hook "does not expose a typed rejection API").
- Rewrite args: assign `event.input = {...}` (or mutate) in execute.before. [FACT core/src/tool.ts:73-82: after trigger, `event.input` is what executeTool receives; the built-in subagent plugin does exactly `event.input = input`, core/src/tool/plugin/subagent.ts:271]. You may also reassign `event.tool` to retarget the call (tool.ts:74-78 resolves `event.tool` after the hook). Hooks also run for Code Mode inner calls (tool.ts:104 via CodeMode callback).
- Rewrite results: in execute.after set `event.result = {...event.result, ...}` (output/content/metadata) when status "completed"; for "error", `event.error` is mutable and is what is re-raised (tool.ts: `return yield* afterEvent.error`). Image content is normalized after the hook.
- Inject context: `session.hook("context", e => e.system.push({type:"text",text}))` or edit `e.messages`; affects only the outgoing call, not history (docs). `prompt` hook edits persisted user input; `ctx.session.synthetic({sessionID,text})` adds a synthetic message. Caveats: #44788 and #43731 below.
- Permissions: [FACT core/src/permission.ts:171-191] order = configured rules deny (final, hook NOT invoked) -> else compute allow/ask from rules+saved approvals -> `evaluate` hooks run (for allow and ask) and may set `effect` (can tighten OR relax, e.g. ask->allow) and `message` (denial reason / prompt text). Custom tools can call `ctx.permission.assert({sessionID, action, resources, source, save})`. Declarative config: ordered `permissions: [{action, resource, effect}]`, actions renamed (bash->shell, task->subagent, write/patch->edit), last match wins (https://opencode.ai/v2/docs/migrate-v1/). Admin-enforced restrictions must use policies, not permissions.
- Resolved tool identity (v1 #56820, resolves earlier "not verified"): still OPEN, filed 2026-10-18 against v2.0.27, labelled [FEATURE]. [FACT core/src/tool.ts:73-78] The hook receives the model-facing call name (`event.tool`); the alias to actual executor is resolved from request-specific `definitions` AFTER the hook. [INFERENCE] Matching on `event.tool` is reliable for built-in names and unaliased tools; tools renamed by `session.hook("context")` or namespaced (e.g. `acme_greeting`, MCP `server_tool`) are matched by their effective/advertised name. Use `ctx.tool.list()` ids to enumerate effective names.
- Permission rules vs rewritten command (v1 #35882): v1 issue, open; v2 ordering not tested [UNVERIFIED].

## 4. Canonical vocabulary mapping
| Canonical | v2 mechanism |
|---|---|
| session start | event `session.created` (has `parentID?`, agent, model, location) via `ctx.event.subscribe`; or inject on first `context` hook |
| session end / idle | events `session.idle` / `session.status` (idle|busy|retry), `session.deleted`, `session.archived`; plugin cleanup fn on unload |
| user prompt submit | `session.hook("prompt")` (edit text/files/delivery; cannot reject); event `session.inbox.enqueued`/`delivered` |
| pre-tool | `tool.hook("execute.before")` (block by throw, rewrite input/tool) ; `permission.hook("evaluate")` for allow/ask/deny; `shell.hook("create.before")` for shell command/env |
| post-tool | `tool.hook("execute.after")`; events `session.tool.called/success/failed/progress` |
| stop / turn finished | events `session.execution.succeeded|failed|interrupted` (reason user/shutdown/superseded/inactivity), `session.step.ended`, `session.idle`. [INFERENCE] No blocking "Stop hook"; to force continuation call `ctx.session.prompt/synthetic` from the event handler |
| compaction | `session.hook("compaction")` (override summary via `result`), events `session.compaction.started/ended/failed` |
| subagent | subagent is a tool named `"subagent"` (core/src/tool/plugin/subagent.ts:17) so `execute.before/after` with `tool==="subagent"`; child sessions emit `session.created` with `parentID`; permission action `subagent` |
| permission | `permission.hook("evaluate")`; events `permission.asked/replied` |
Event type names verified in packages/schema/src/session-event.ts, session-status-event.ts, permission.ts. Public stream = ServerDefinitions in schema/src/event-manifest.ts.

## 5. Loading
- [FACT] Local auto-discovery: direct `.ts`/`.js` files and immediate plugin directories under `plugin/` and `plugins/` of every discovered `.opencode/` dir and the global config dir `~/.config/opencode/` (core/src/plugin/source-directory.ts `names = ["plugin","plugins"]`; docs https://opencode.ai/v2/docs/plugins/). A `plugins/` dir beside root `opencode.json` is NOT discovered; must be configured explicitly. Hot-reload via file watcher; unwatched local deps may need `opencode service restart`.
- [FACT] Config key: `plugins` (native v2) = array of string | `{package, options}`; string forms: npm name, `name@ver`, scoped, `./rel` (relative to the declaring config file), absolute, `file://`, git specs (`opencode plugin add github:org/repo`). `"-id"` removes/disables, `"*"` all, `.*` prefix. Legacy `plugin` (string | [string, options]) is normalized into `plugins` (core/src/config/normalize.ts:185-190) and flagged deprecated in the schema https://opencode.ai/config.json. [FACT] Use `plugins`; do not emit `plugin`.
- [FACT] Docs list file paths (`../shared/plugin.ts`) as config entries, but code rejects a configured absolute path that is a file ("configured plugin path must be a directory", core/src/config/plugin/source.ts scan()). [INFERENCE] Docs/code mismatch; safe approach = put single files in `.opencode/plugins/` (auto-discovered file path is accepted) or configure a directory.
- [FACT] npm/git plugins: installed by OpenCode (`opencode plugin add|list|check|update|remove`), cached, unpinned ones checked for updates; package needs `exports` with entry (resolved `server` then root), `dependencies: {"@opencode/plugin": ...}`; `effect` must be a peer dep, never bundled (packages/plugin/README.md). Local-plugin npm dependency installation: no `bun install`-style step found in core/src/plugin (grep of package.json/bun install: none) [INFERENCE: unlike v1, supply deps yourself/node_modules].
- [FACT] Imports of `effect` and `@opencode/plugin` (and subpaths) are rewritten to the host's instances (packages/plugin/src/runtime-modules.ts `runtimePackages`; README). BUT open bug #50434: local plugins failed with `Cannot find package '@opencode/plugin'` on 2.0.12-2.0.20 (global dir too); comments through 2026-10-18; a fix PR was requested but no merge seen. https://github.com/anomalyco/opencode/issues/50434
- Type-only import: [INFERENCE] `import type {...} from "@opencode/plugin"` is erased by the Bun transpiler, so it cannot trigger resolution; (loader scan in source.bun.ts uses Bun.Transpiler.scan on imports - an `import type` is not listed as a runtime import). Not executed here.
- Single generated file: [FACT] `export default { id: "x", setup(ctx) {...} }` satisfies the loader schema (`Schema.Struct({id, setup: fn})`; extra keys allowed, as the dual-export doc relies on) and `Plugin.define` is identity, so no `@opencode/plugin` runtime import is needed. Put it at `.opencode/plugins/<id>.ts`. Local plugin `id` must be stable (storage scoped by it; used in `-id` disabling and `/plugins` status).

## 6. Open bugs affecting hooks (all open unless noted; state at 2026-10-20)
- #51596 v2: execute.before rewrite executes but chat shows pre-hook input (cosmetic; execution uses rewritten input, confirmed by server logs). https://github.com/anomalyco/opencode/issues/51596
- #56820 resolved tool identity not exposed (feature, 2026-10-18). #35882 permission rules vs rewritten shell command (v1-era feature request, open).
- #47356 `permission.evaluate` not invoked for shell commands starting with `cd` (beta-19086, 2026-09-04) - guard bypass risk; do not rely on evaluate alone. https://github.com/anomalyco/opencode/issues/47356
- #44788 `ctx.event.subscribe` delivered zero events and `session.hook("context")` mutations / synthetic injections not reaching the model (beta-18050, Sep 2026; later comments through 2026-09-11 confirm on beta-19271). Current-release status not re-tested [UNVERIFIED]. https://github.com/anomalyco/opencode/issues/44788
- #43731 context-hook mutations of existing message parts persist into session storage. #52618 registering `session.hook("http.request")` caused failed plugin reload (2.0.21). #50434 import resolution (above). #57217 transform ordering cannot be forced last. #48683 headless `run` exits before plugin background work finishes. #48138 no v1 compat layer. #52837 (skip field for execute.before) closed completed 2026-10-17 [what shipped not verified]; v1 #47674 (`permission.ask` dead) closed 2026-10-14 - irrelevant to v2 (replaced by `evaluate`).

## 7. v1 vs v2 and generator recommendation
| Aspect | v1 (`@opencode-ai/plugin` 1.19.3) | v2 (`@opencode/plugin` 2.1.0) |
|---|---|---|
| Export | named/default fn returning hooks object (or `{server}`) | `export default {id, setup(ctx)}` |
| Hook args | `(input, output)` | single mutable event |
| Pre-tool | `tool.execute.before` throw / `output.args` | `tool.hook("execute.before")` throw / `event.input`, `event.tool` |
| Post-tool | `tool.execute.after` {title,output,metadata} | `execute.after` `status`+`result|error` |
| Permission | `permission.ask` (dead code until recently) | `permission.hook("evaluate")` (works; cd bug #47356) |
| Events | `event` hook | `ctx.event.subscribe()` async iterator (cleanup via AbortController) |
| Prompt/context | `chat.message`, `experimental.chat.*.transform` | `session.hook("prompt"|"context")` |
| Compaction | `experimental.session.compacting` | `session.hook("compaction")`, compaction events |
| Shell | `shell.env` | `shell.hook("create.before")` (cmd, cwd, timeout, env) |
| Config key / dirs | `plugin`; `.opencode/plugin(s)/` | `plugins`; `.opencode/plugins/` (+ `plugin/`) |
| Bun `$` / client | passed in | not provided; ctx is the client |
| Deps | `.opencode/package.json` + bun install | none for local (infer), npm via `opencode plugin add` |
Recommendation (INFERENCE grounded above): target v2 only; generator emits `.opencode/plugins/<id>.ts` containing one plain `export default { id, setup }` object with NO runtime import of `@opencode/plugin` (use `import type` or JSDoc if typing is wanted) to avoid #50434; register one hook per canonical event inside `setup`; generate `plugins` config only when referencing packages/directories. Mapping: PreToolUse -> execute.before (throw = block, assign `event.input`), PostToolUse -> execute.after, UserPromptSubmit -> `session.hook("prompt")` (cannot reject; use a `permission`/pre-tool guard for blocking), SessionStart/End/Stop/Subagent -> `event.subscribe` filtered by type (note #44788), PreCompact -> `compaction` hook, shell-command hooks -> `child_process`/`Bun.spawn` inside handlers (no Bun `$` in ctx), tool-matcher via `event.tool` regex. Pair block-hooks with declarative `permissions` deny rules (evaluate bypass #47356; deny rules are final). Optional dual-runtime output: spread `{...definition, async server(){...}}` only if v1 >= 1.18.29 support is required. Pin and test against a specific `opencode --version` since 2.x minors changed plugin contracts (2.1.0 `native` rename). Emit `id` with a namespace prefix (e.g. `ai-dev-tooling.hooks`), since removal/status are by id.
