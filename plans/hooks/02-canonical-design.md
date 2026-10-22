# 02 Canonical design

Note: the object structure that implements this design (classes, interfaces, SOLID audit, agnostic guardrails) is in `04-object-design.md` and supersedes the code-placement statements in sections 3, 4, 6 and 7 below. Corrections verified against `src/` on 2026-10-20 are applied in place.

Grounding (files inspected): `src/types.ts` (`KINDS`, `HarnessDefinition`), `src/contracts/command.yaml` and `plugin.yaml`, `src/definitions/{index,command,plugin}.ts`, `src/lib/{contracts,authoring,selection,source,render,harness,installation}.ts`, `src/harnesses/{claude-code,opencode,codex}.yaml`, `docs/harness-transforms.md`, `tests/{golden,contracts}.test.ts`, `bundled/plugins/evidence-kit/PLUGIN.yaml`.

## 1. Reconciliation with docs/hooks-design.md

Kept: hook is a first-class kind with its own package; reuse `DefinitionBase`/`EntityId`; typed discriminated unions, unknown keys rejected; contract in `src/contracts/hook.yaml`; generated native code is an adapter artifact, not a second canonical definition; never execute handler code during create/validate/plan/install; unsupported combinations fail planning (never inert files or weaker handlers); ownership of individual registrations with stable identity and drift detection; `install` produces an isolated artifact, `connect --target` activates.

Contradicted or superseded by research:

| docs/hooks-design.md says | Research says | Resolution |
| --- | --- | --- |
| "Codex support needs its own documentation audit; no compatible mechanism claimed" | Codex has stable native hooks, enabled by default, near-Claude schema [cx §1, §4]; confirmed locally (`codex features list`: `hooks stable true`) | Codex is a first-class target from the pilot. |
| OpenCode target is V2 (`@opencode/plugin`, `Plugin.define`, `ctx.tool.hook`); "V1 plugin hook objects are not V2 implementations" | Official docs (updated 2026-10-19) still document v1; v1 is stable in 1.19.x; v2 package 2.1.0 exists but is a different API [oc §1, §8] | **User decision: target v2.** Details and caveats in `research/opencode-v2.md`; the adapter template is profile data, so v1 can be added later as a separate revision. Q1 resolved. |
| Behaviour is `observe` only; blocking deferred | Blocking and input rewriting are native in all three clients for `tool.before` [oc §5, cx §5, cc Output] | Typed `effects` list (observe by default); the pilot is `deny` capable because that is the main reason people use PreToolUse. |
| Canonical events `tool.before`, `tool.after{outcome}` | Same shape fits; adds more events | Keep these names and the `outcome` field; extend the vocabulary (01 section 1). |
| Selector `operations` deferred; only `all` | Matching is client-specific (regex vs code) | Keep `all` plus a closed `tools` list reusing the existing `client:*`/`mcp:*` vocabulary and profile `$map`; no regex (01 section 4). |
| `command` + `args`, no shell | Codex only has a shell-string `command` [cx §4] | Profiles render one command line; the portable runner is the only command, so shell quoting never touches user data. |
| Ownership at hook-array level | Correct; Codex/Claude arrays of matcher groups, OpenCode owns whole files | Adopted (section 7). |
| Redaction, size bounds, local diagnostic sink | Not contradicted | Adopted in the runner (section 6). |

## 2. Package and definition

Directory `hooks/<name>/` with entrypoint `HOOK.yaml`, with `directory: hooks` in the contract (the real folder source, used by `src/lib/source.ts:54-56`; `kindFolder` in `src/types.ts` is unused). Contract `src/contracts/hook.yaml` mirrors `command.yaml`: entries `HOOK.yaml` (required), optional recursive `scripts`, `references`, `templates`, `assets`, optional `README.md`, `LICENSE`; `additionalEntries: false`.

```yaml
schemaVersion: 1
kind: hook
name: guard-secret-reads
description: Deny reads of dotenv files.
version: 1.0.0
dependencies: []          # common.yaml#/$defs/dependencies
events:
  - name: tool.before     # canonical vocabulary, 01 section 1
selector:
  kind: tools             # all | tools
  tools: ["client:read", "mcp:filesystem.read_text_file"]
effects: [deny]           # observe | deny | rewrite-input | rewrite-output | add-context | continue-turn
handler:
  type: command           # only variant in v1; discriminated union for later http/mcp_tool
  command: node
  args: ["{path:hooks/guard-secret-reads/scripts/guard.js}"]
  cwd: project            # project | package
  timeoutSeconds: 10
  onError: allow          # allow | deny  (fail-open or fail-closed, enforced by the runner)
onUnsupported: fail       # fail | skip (explicit, per hook)
```

`{path:...}` is the existing installer token resolved by `render.ts` (`resolvePath`) to the installed absolute location of a resource; it replaces the proposal's `${HOOK_PACKAGE_ROOT}`. `args` may contain `{env:NAME}`-style symbolic references through the existing `actions` mechanism; no secret values appear in definitions.

Typed interface `src/definitions/hook.ts`:

```ts
export type HookEventName = 'tool.before' | 'tool.after' | 'prompt.submit' | 'session.start'
  | 'session.end' | 'turn.end' | 'permission.request' | 'subagent.start' | 'subagent.stop'
  | 'compact.before' | 'compact.after';
export type HookEvent = { name: Exclude<HookEventName, 'tool.after'> }
  | { name: 'tool.after'; outcome: 'success' | 'failure' | 'any' };
export type HookSelector = { kind: 'all' } | { kind: 'tools'; tools: string[] };
export type HookEffect = 'observe' | 'deny' | 'rewrite-input' | 'rewrite-output' | 'add-context' | 'continue-turn';
export interface CommandHandler { type: 'command'; command: string; args: string[]; cwd: 'project' | 'package'; timeoutSeconds: number; onError: 'allow' | 'deny' }
export interface HookDefinition extends DefinitionBase<'hook'> {
  events: HookEvent[]; selector: HookSelector; effects: HookEffect[];
  handler: CommandHandler; onUnsupported: 'fail' | 'skip';
}
```

The contract JSON Schema validates the same union via the existing evaluator (`oneOf`, `const`, `enum`, `additionalProperties: false`; see `validateContractData` in `src/lib/contracts.ts`). Cross-field rules (a `tool.after` outcome only on `tool.after`; `tools` non-empty; effects subset allowed by event; selector tools only on tool events) are enforced in `parseDefinition` beside the existing `validateCapabilities` call, with the allowed-effect table living in a small typed module, not in profile logic. `nativeFields` in `hook.yaml` lists optional fields a profile may map (`timeoutSeconds`, `onError`, `cwd`); unreferenced ones become advisory notes, as for other kinds (`src/lib/harness.ts` `advisoryFields`).

## 3. Profile mapping (generic, directive syntax)

The single harness schema (`src/contracts/harness.yaml`) gains a required `hooks` object. Required keeps "every profile satisfies the same schema"; clients without support set `mode: none`. Shape:

```yaml
hooks:
  mode: config            # config | file | none
  resourcePath: .claude/hook-resources/{name}     # runner + mapping files, like other kinds
  events:                 # key absent = event unsupported on this client
    tool.before:
      native: PreToolUse
      effects: [deny, rewrite-input, add-context]
      selector:           # how a canonical selector becomes the native matcher
        $from: $hook.selector.tools[]
        $key: $this
        $map: { "client:read": [Read], "client:shell": [Bash] }
        $else: "mcp__{$server}__{$operation}"
      matcherJoin: "|"
      input:  { ... }     # native stdin/args -> canonical envelope paths (section 6)
      output: { ... }     # canonical decision -> native output (section 6)
  config:                 # mode: config
    path: .claude/settings.json
    format: json
    section: hooks
    group:                # one registration group, per event
      matcher: $matcher
      hooks:
        - type: command
          command: "{runner}"
          timeout: $hook.handler.timeoutSeconds
```

All values are existing `$` references, directives (`$from`, `$use`, `$map`, `$key`, `$else`, `$unique`) and `{...}` interpolation from `docs/harness-transforms.md`; new tokens (`{runner}`, `$matcher`, `$event`) are provided generically by the renderer as capital-case meta values like `$<kind>.NAME`. Concrete mappings:

| Client | mode | Event key | Output |
| --- | --- | --- | --- |
| Claude Code | `config` | event name as JSON key in `hooks` of `.claude/settings.json` (global: `~/.claude/settings.json` via `scopes.global.pathMappings`) | `{matcher, hooks:[{type:command, command, timeout}]}` [cc Configuration Schema] |
| Codex | `config` | same JSON shape in `.codex/hooks.json` (open question Q3 on `config.toml`) | same group shape; `timeout` seconds [cx §4] |
| OpenCode | `file` | n/a (hook names inside the file) | `.opencode/plugins/{name}.ts`, one owned file per hook |

Directive limits: `src/lib/harness.ts` only reads `$kind.path` references for advisory detection, which still works because `hook` is added to `KINDS`. `parseHarnessDefinition` currently types `transforms` as `Record<Exclude<Kind,'plugin'|'mcp'>, FileTransform>` and parses `contentKinds`; `hook` is excluded from both (it has its own `hooks` block), so `transforms` in `harness.yaml` stays four entries.

Support checks are data driven: at plan time `render` intersects each hook's `events` and `effects` with `profile.hooks.events[...]`; a missing event or effect raises `profile cannot represent <event>/<effect>` (the same style as the existing rule activation error in `render.ts`) unless `onUnsupported: skip`, in which case a `projection.notes` entry records the omission. No client name appears in the check.

## 4. Clients without config hooks (OpenCode): file mode

OpenCode has no `hooks` key in config; hooks are plugin code [oc §7]. Generic mechanism: `hooks.mode: file`. The profile supplies `file.path` (`.opencode/plugins/{name}.ts`), an `encoding: text`, and a template string (YAML block scalar) assembled from interpolation (`{$hook.NAME}`, `{$matcherExpression}`, `{$timeoutMs}`, per-event snippet from `events.<event>.snippet`). `render.ts` writes it with the existing `addFile`, so ownership, digest, drift and removal reuse the file machinery in `src/lib/installation.ts` (kind `file`). The generated file is an adapter artifact: its first line states it is generated and from which `hook:<name>` digest; the canonical copy stays under `canonicalPath`.

Sketch of the OpenCode v2 template for `tool.before` (profile data, not code in `src/`; verified API per `research/opencode-v2.md`, to be smoke-tested in Phase 0.4):

```ts
// generated by ai-dev-tooling from hook:{name} (digest {digest}); do not edit
import { spawnSync } from "node:child_process"
export default {
  id: "ai-dev-tooling.{name}",
  setup(ctx) {
    ctx.tool.hook("execute.before", async (event) => {
      if (!({$matcherExpression})) return
      const decision = run({$runnerCall}, { event: "tool.before", tool: event.tool, args: event.input, sessionID: event.sessionID })
      if (decision.decision === "deny") throw new Error(decision.reason ?? "blocked by hook")
      if (decision.updatedInput) event.input = decision.updatedInput
    })
  },
}
```

There is deliberately no import of `@opencode/plugin` (the type helper `Plugin.define` is the identity function, and local plugins failing to import it is open issue #50434); the loader only needs a default export with `id` and `setup`. Throwing in `execute.before` fails that one call and the model sees the error; assigning `event.input` rewrites arguments (research/opencode-v2.md section 3). `event.tool` is the model-facing name, so the matcher compares model-facing ids (resolved identity is open issue #56820). `node:child_process` is a built-in, not the plugin package; its availability in the plugin runtime is a Phase 0.4 smoke item. The generated plugin spawns the same runner as the other clients (section 6). Per-hook files are used rather than one aggregate because OpenCode runs all plugins' hooks in sequence, so no merging is needed and removing a hook deletes one owned file. Pair `deny` hooks with declarative permission deny rules (#47356: `evaluate` is not invoked for `cd` commands).

Because `mode: file` and `mode: config` are generic profile discriminators (a client that later gains config hooks switches mode in YAML), `src/` contains no OpenCode, Claude or Codex branch.

## 5. Dependency closure and plugin rules

- Add `'hook'` to `KINDS`; `EntityId` and `entityId()` follow automatically. The kind list is hard-coded in two more places that must be derived from `KINDS`: the wildcard-selector regex in `src/lib/selection.ts:10` and the id pattern in `src/contracts/common.yaml:12`.
- `definitionDependencies` (`src/lib/contracts.ts`): include `dependencies`; scan `handler.args`/`handler.command` for `{path:<folder>/<name>/` tokens (the existing scan at `src/lib/contracts.ts:133-142` covers only `mcp.transport`, with a folder list `(agents|skills|rules|commands|mcp)` that lacks `plugins` and `hooks` and converts folder to kind with `slice(0,-1)`; replace it with a folder->kind map built from the loaded contracts' `directory:` values) and add the referenced entity as dependency, so a hook calling a skill-owned script pulls that skill into the closure. Closure traversal in `selection.ts` already handles cycles.
- Plugin `components` may list `hook:<name>`; `components` items use `common.yaml#/$defs/id`, whose pattern must admit `hook`. The bundle manifest continues to be a portable dependency record; hook activation comes from the normal hook outputs, not from emitting native plugin `hooks.json`. The existing note in `render.ts` ("native plugin hooks and runtime code are not executed") and `docs/client-compatibility.md` line 47 must be reworded: plugin-bundled native hooks stay out of scope, but `hook:` components are rendered as hooks.
- Agents and commands may depend on a hook only through ordinary `dependencies`; no new reference fields.
- A hook never depends on an `agent` for selection or scoping in v1 (Claude subagent-scoped frontmatter hooks [cc Plugin Hook Distribution] are out of scope).

## 6. Portable handler contract and normalization

One runner, shipped as package-owned compiled JavaScript (`src/runtime/*.ts` -> `dist/src/runtime/*.js` via `tsc`, shipped under `package.json` `files: dist/src`; `scripts/build-assets.ts` only handles `bundled/` capsule helpers, so it is not involved; classes in `04` section 2.7), is copied into each installed hook's `resourcePath` as a resource and is the only command registered with a client. It is data driven: it reads a mapping file `hook.json` emitted next to it from profile `events.<event>.input/output` templates, and contains no client-specific code.

Flow: native payload -> (mapping `input`) -> canonical envelope on handler stdin -> handler -> canonical decision on stdout -> (mapping `output`) -> native stdout/exit code.

Envelope (stdin to handler, JSON, `schemaVersion: 1`): `hookId` (`hook:<name>`), `event` (canonical), `harness` (profile name, data), `sessionId`, `projectRoot`, `cwd`, optional `tool: {name, nativeName, input, result?, error?}`, optional `prompt`, optional `source`, and `native` (untouched native payload; absent fields stay absent). Input is bounded (default 1 MiB, truncation flagged with `truncated: true`); nothing is silently redacted and nothing is logged.

Handler result (stdout JSON, optional): `{schemaVersion:1, decision?: "allow"|"deny", reason?, updatedInput?, updatedOutput?, additionalContext?, systemMessage?}`. Exit codes: `0` ok (empty stdout = no opinion; this is "no objection", not approval, matching [cc Key Decision Rules]); `2` deny with stderr as reason (the convention Claude and Codex already share [cc Exit Codes, cx §5]); any other code or timeout is a handler error, resolved by `handler.onError` (`allow` logs a diagnostic to stderr, `deny` converts to a deny). Output size is bounded (64 KiB stdout, 8 KiB stderr excerpt).

Native rendering of the decision (profile `output` data): Claude `hookSpecificOutput.permissionDecision`/`permissionDecisionReason`/`updatedInput` or exit 2; Codex the same field names for PreToolUse, `ask` never emitted [cx §5]; OpenCode `throw`/`Object.assign` in the template. A field the event cannot honour on a client (for example `updatedInput` on a Codex tool that lacks a string `command`) is dropped with a stderr diagnostic; planning has already rejected static effect mismatches. Fail-open on runner crash for Codex is a documented limit (01 section 3).

Runner env: `HOOK_ID`, `HOOK_PROJECT_ROOT`; the process otherwise inherits the client environment; no variables are injected from definitions. The handler runs without a shell (`spawn` with argument vector) in `project` or `package` cwd; the shell only parses the single runner command line the client requires.

## 7. Install, update, uninstall, scopes

- `install` renders an isolated artifact: hook resources (runner, `hook.json`, handler scripts) land under the profile's hook `resourcePath` as ordinary owned files with executable bits preserved; config registrations are staged as `ConfigOutput` entries. Nothing runs.
- `connect --target` (see `docs/cli.md`) places them: file outputs as for other kinds; config registrations merged into the target file.
- Config merge: current ownership is per top-level key of a map (`ConfigOwnership.entries`, compared with `stable()`, edited per key; `src/lib/installation.ts:18,145,158-161,228-231,257-259`). Hooks need ownership of individual groups inside shared arrays, so the merge becomes a strategy (`EntryMerge` extracted behaviour-preservingly, new `GroupMerge`), selected by a new generic `ConfigOutput.merge: 'entries' | 'groups'` (default `entries`). Details, identity rule and conflict behaviour in `04` section 2.6; the Phase 0.5 state-parser check decides whether a schema version bump is needed.
- Scopes: `project` and `global` come from the profile `scopes` layout (`root` and `pathMappings`), identical to other kinds. No `local`/private scope, no managed/org scope.
- Rollback and transactions reuse `src/lib/storage.ts` change records.
- Codex trust: installer never writes trust hashes; `projection.notes` and `connect` output state "review in /hooks before hooks run; updating a hook requires re-review" (profile `hooks.notes` string, generic).

## 8. Security

- Commands run as the user with the client's privileges; the definition declares the command and args, the installer never builds shell strings from user data.
- No secrets in definitions, mapping files, generated plugins or notes; environment is referenced symbolically (`{env:...}` actions) and resolved only at client runtime. Hook definitions with literal values matching secret-like patterns are rejected by validation (same posture as the global no-hardcoded-credentials rule).
- Nothing executes during create, validate, plan, install or connect; the first execution is a client session after the user opts in.
- Trust: Codex requires explicit review; OpenCode and Claude auto-run, so `connect` prints an explicit activation warning and `--dry-run` lists every command line that would become active.
- Absolute-path resolution only through `{path:}` tokens; `relativePath` rejects traversal, and generated adapter paths are checked against `.ai-dev-tooling/` collisions by `render.ts` `addFile`.
- Hooks are guardrails: documentation must not claim enforcement (Codex says so itself [cx §2]; OpenCode path coverage is incomplete [oc §5]). Pair with native permission config for defense in depth.
- Prompt-injection posture: handler stdin contains untrusted tool input and prompt text; handlers must treat it as data. The runner never evals it.
