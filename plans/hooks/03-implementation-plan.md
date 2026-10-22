# 03 Implementation plan

Status: Draft (read-only once approved). Object structure is defined in `04-object-design.md`; wire formats in `02-canonical-design.md`; client behaviour in `01-capability-matrix.md`.

Rules for execution (from the repository and the user's standing rules):

- Complete Phase 1 (the pilot) fully, with all three clients green and reviewed, before Phase 2. Pilot before broad application.
- Every phase ends with `npm run build`, `npm run check`, `npm test`, `npx tsc --noEmit`, a grep for `any` in changed files, and a docs update in the same change (`docs/` and `CHANGELOG.md`; keep-docs-current rule).
- Tests use temporary roots (`tests/helpers.ts` `fixture`), never `~/.agents`.
- No harness names in `src/`. Only `src/harnesses/*.yaml` carry client knowledge. Enforced by tests (`04` section 1).
- Test-first within each step: write the failing test (or contract suite), then the class.
- Strict TypeScript, no `any`, no `// @ts-ignore`; never weaken a contract to make code pass.
- Each step is its own commit. Docs and ADR updates ride with the step that changes behaviour.

Existing wiring (verified 2026-10-20; see `04` "Verified facts"): kinds in `src/types.ts` `KINDS`; folder from each contract's `directory:`; contracts `src/contracts/<kind>.yaml`; interfaces `src/definitions/`; closure `src/lib/contracts.ts` `definitionDependencies` and `src/lib/selection.ts`; rendering `src/lib/render.ts` (one function, per-kind `if`); profiles `src/models/harness.ts` and `src/lib/harness.ts` against `src/contracts/harness.yaml`; ownership and merge `src/lib/installation.ts`; golden tests `tests/golden.test.ts`.

## Phase 0 Decisions, fixtures, prerequisites (no feature code)

0.1 Get answers to Q2-Q4 and Q7-Q11 (below). Q1 is decided (OpenCode v2).
0.2 **Harness-agnostic prerequisite** (separate commit, its own review): remove the existing violations so the agnostic test can be strict.
  - `src/cli.ts:109` default harness `codex` -> require `--harness` or read a configured default from data; `src/cli.ts:34,38` help text -> generic wording or list profiles discovered at runtime; `src/lib/contracts.ts:119` the `opencode/`/`claude-code/` metadata-prefix rejection -> derive the prefixes from loaded profile names; `scripts/check-package.ts:10` -> derive from `src/harnesses/*.yaml`.
  - Add `tests/harness-agnostic.test.ts` (names read from `src/harnesses/`, empty allowlist at the end of this step). Needs user approval (Q11) because it changes existing CLI behaviour.
0.3 Fixtures per client for `tool.before` under `tests/fixtures/hooks/` (native stdin payloads, expected native registrations), from research. Mark unconfirmed fields.
0.4 **Smoke on real clients** in a scratch project (outcome goes in the ADR, not code):
  - Claude Code and Codex accept the group JSON; Codex `hooks.json` vs inline `config.toml` warning (Q3).
  - **OpenCode 2.1.x**: a `.opencode/plugins/<id>.ts` containing only `export default {id, setup}` and **no import** loads; `ctx.tool.hook("execute.before", ...)` throwing blocks the call; assigning `event.input` rewrites; `node:child_process` is available in the plugin runtime; tool ids (`read`, `bash`) as seen by `event.tool`; behaviour of #50434, #47356, #51596 on the pinned version. If the file does not load or cannot block, stop and take Q1's fallback (v1 template) back to the user.
0.5 Read-only check of the schemaVersion 3 state parser (`src/lib/installation.ts` ~102-104): does an optional `merge` field need a version bump? Record the answer for step 6.
0.6 Check `tsconfig.json` module format so the runner (step 4) can be copied as a self-contained directory of compiled files.
Exit: fixtures committed, answers recorded, smoke results written down, agnostic test green.

## Phase 1 PILOT: `tool.before` on all three clients

Scope fixed: event `tool.before`; selectors `all` and `tools`; effects `observe`, `deny`, `rewrite-input`; handler `command`; no `tool.after`. Build order puts the simplest delivery first: file mode (OpenCode and the synthetic profile) reuses `addFile`, so it comes before the config-group merge that needs new ownership logic.

### Step 1 Definition kind (data objects, validation)
Objects: `HookDefinition`, `HandlerSpec`, `EventSpec`, `EventCatalog`, `HookRule` + 6 rules, `HookValidator`.
Files:
- `src/types.ts`: add `'hook'` to `KINDS`; `transforms` type becomes `Record<Exclude<Kind,'plugin'|'mcp'|'hook'>, FileTransform>` (hook has its own `hooks` block; do not add `transforms.hook`).
- `src/definitions/hook.ts` (new); `src/definitions/index.ts`: union member, re-export, `instructionsFor` case returns `''`.
- `src/contracts/hook.yaml` (new; `directory: hooks`; entries `HOOK.yaml`, optional `scripts`, `references`, `templates`, `assets`, `README.md`, `LICENSE`; `additionalEntries: false`; `nativeFields: [timeoutSeconds, onError, cwd]`).
- Kind-list copies: `src/contracts/common.yaml:12` id pattern, `src/lib/selection.ts:10` wildcard regex (derive from `KINDS`), `src/lib/harness.ts:10` `contentKinds` (hook excluded on purpose).
- `src/hooks/vocabulary/event-catalog.ts`, `src/hooks/validation/*.ts`, `src/hooks/index.ts` factories.
- `src/lib/contracts.ts`: one delegation line in `parseDefinition` for kind `hook` -> `HookValidator`; `definitionDependencies`: scan the `{path:<folder>/<name>/` tokens in `handler.command`/`args`, fixing the folder list and `slice(0,-1)` conversion so `hooks` and `plugins` are handled by a folder->kind map built from the loaded contracts' `directory:` values (no new literal list).
- `src/lib/authoring.ts` scaffold case `hook` (minimal valid `tool.before`, `selector: all`, placeholder handler that is refused until replaced, like the MCP placeholder); `src/cli.ts` help text lists kinds from `KINDS`.
Tests: `tests/contracts.test.ts` loops `KINDS` (add `requiredField: events`, `wrongField: prompt`); `tests/hooks/rules.test.ts` one test per rule, including every illegal effect/event/selector combination; closure test that a hook calling a skill-owned script pulls the skill in.
Acceptance: `npm test` green; a hook package validates and an invalid one fails with named messages; no harness names added.

### Step 2 Profile schema and view objects
Objects: `HookProfile`, `EventBinding`, `SelectorMapper`, `Matcher`.
Files: `src/contracts/harness.yaml` required `hooks` object (`mode`, `resourcePath`, `events`, `config` | `file`, optional `notes`; `additionalProperties: false`); `src/types.ts` `HarnessDefinition.hooks` (discriminated on `mode`); `src/models/harness.ts` constructs `HookProfile`; `src/lib/harness.ts` validates and feeds `referencedFields` so advisory fields work; `src/hooks/profile/*.ts`.
Profiles: `src/harnesses/{claude-code,codex}.yaml` `mode: config`; `opencode.yaml` `mode: file` (v2 template, `04`/`02` section 4); each declares only `tool.before`. New `tests/fixtures/profiles/synthetic.yaml` (invented native names, both modes via two variants).
Tests: schema tests (missing `hooks`, unknown mode, event without `native`, `mode: none`); `HookProfile` unit tests; `SelectorMapper` tests using the synthetic profile mapping table.

### Step 3 Projection seam, compatibility, registration (no emitters yet)
Objects: `KindProjector`, `ProjectorRegistry`, `ProjectionContext`, `OutputSink`, `CompatibilityPolicy` (`StrictCompatibility`, `SkipAwareCompatibility`), `HookRegistration`, `RegistrationBuilder`, `HookProjector`.
Files: `src/lib/render.ts` gains the single early registry lookup and implements `OutputSink` over its existing `addFile`/notes helpers; the plugin note at `render.ts:113` is reworded ("hook components are rendered; native plugin hook files are not"). `src/hooks/projection/*.ts`.
Tests: fake `OutputSink`; compatibility matrix tests (supported, unsupported event, unsupported effect, `skip` with note); registration builder with the synthetic profile; `architecture.test.ts` (import direction, no cycles).
Acceptance: render of an existing collection is byte-identical to before (all golden files unchanged) because no hook exists yet.

### Step 4 Runner (runtime objects)
Objects: `RunnerConfig`, `InputMapper`, `Envelope`, `Decision`, `ProcessHost`/`SpawnProcessHost`, `DecisionParser`, `ErrorPolicy`/`FailOpen`/`FailClosed`, `OutputMapper`, `HookRunner`.
Files: `src/runtime/*.ts` (compiles to `dist/src/runtime/*.js`, shipped via existing `files: dist/src`); copied as a unit into each hook's `resourcePath`. `scripts/check-package.ts` additionally asserts the runtime directory is present in the package.
Tests: `tests/hook-runner.test.ts` with a fake `ProcessHost` (exit 0/2, JSON deny, timeout, oversize stdout, malformed JSON, `onError` allow/deny, envelope shape, truncation flag) plus one end-to-end test with a real temp-dir handler script; `error-policy-contract.test.ts` over both policies.
Acceptance: runner passes with no import from `src/lib`, `src/hooks` or `src/models` (architecture test).

### Step 5 Emitters: file mode first, then config groups
Objects: `HookEmitter`, `GeneratedFileEmitter`, `ConfigGroupEmitter`, `NullEmitter`, `EmitterRegistry`.
5a `GeneratedFileEmitter` (OpenCode and synthetic file variant): renders the profile template through the existing interpolation, writes via `OutputSink.addFile`. Injects runner assets, `hook.json`, and the generated first-line provenance comment.
5b `ConfigGroupEmitter` (Claude Code, Codex, synthetic config variant): emits `ConfigOutput` with new field `merge: 'groups'` and `entries: Record<event, Group[]>`. `ConfigOutput` is in `src/types.ts` (currently `{alternatePaths?, previousSections?, path, format, entries: DataMap, section}`).
`src/models` config-file support for generic meta values (`{runner}`, `$matcher`, `$event`): inspect `src/models/config-file.ts` first; keep kind-agnostic.
Tests: `emitter-contract.test.ts` runs identical assertions against every emitter and a test double; golden: add `hook:guard` (selector `tools`, effect `deny`) and `hook:audit` (`all`, `observe`) to `tests/golden.test.ts`, regenerate `tests/golden/{claude-code,codex,opencode}.json` with `UPDATE_GOLDEN=1 npm test`, review each diff by hand; synthetic profile golden.

### Step 6 Ownership and lifecycle (merge strategies)
Objects: `ConfigMergeStrategy`, `EntryMerge`, `GroupMerge`, `MergeStrategyRegistry`, `ConfigInstaller` wiring.
6a (own commit, behaviour-preserving): extract today's map-merge logic from `src/lib/installation.ts` into `EntryMerge`; all existing installation/scope tests must pass unchanged.
6b: add `GroupMerge` (element ownership by `stable()` value; conflict messages reuse the existing texts; prune empty arrays/sections; `jsonc-parser` edits keep unrelated bytes); persisted `merge` field optional with default `entries` (per 0.5).
Tests: `merge-contract.test.ts` over both strategies (idempotent apply, remove restores bytes, unrelated content untouched); `installation`/`scopes` tests: install -> connect dry-run and apply -> update -> modified-owned-group conflict -> remove; target containing unrelated user hooks stays byte-identical; project and global scopes; rollback on failure; a Codex-style target with both `hooks.json` and inline TOML hooks yields a note.

### Step 7 Bundled example and docs
- `bundled/hooks/block-dotenv-reads/` (`HOOK.yaml`, `scripts/guard.js` or compiled capsule helper per Q4). `bundled/plugins/evidence-kit` unchanged in the pilot.
- Docs in the same change: `docs/adr/0012-hooks-as-seventh-kind.md` (Proposed -> Accepted; add object design, v2 decision, smoke results, non-goals including the `native` handler); `docs/hooks-design.md` replaced by a pointer or updated per 02 section 1; `docs/definitions.md`, `docs/harness-transforms.md` (hooks block, meta values), `docs/client-compatibility.md` (matrix rows; line 47 plugin wording), `docs/cli.md`, `docs/ARCHITECTURE.md` (new objects and dependency direction), `docs/definition-field-coverage.md` (hook fields; fix its stale 35/139 counts to 38/142 plus the new hook count), `src/lib/README.md`, `src/harnesses/README.md`, `src/contracts/README.md`, `README.md` (six -> seven kinds), `project.devlang`, `CHANGELOG.md` entry, `plans/README.md` status. `AGENTS.md` ("six canonical definitions" -> seven) only after explicit approval (Q7).
- Move `plans/hooks/` to Status: Approved/Implemented per the plans convention once merged.

Phase 1 acceptance:
- `npm run build`, `npm run check`, `npm test` pass; golden diffs reviewed.
- For each of Claude Code, Codex and OpenCode, a `tool.before` hook renders to the expected native artifact, installs to a temp root, connects to a temp project, updates, detects drift, and removes cleanly with unrelated user content byte-identical.
- The same handler script and fixture envelope produce equivalent decisions on all three clients (deny with reason; rewrite input).
- The synthetic profile passes the full suite (proof of agnosticism).
- `tests/harness-agnostic.test.ts` green with an empty allowlist; `tests/architecture.test.ts` green.
- Unsupported combination fails planning with a named reason on at least one client in a test.
- `code-reviewer` agent signs off on SOLID conformance (04 section 4 checklist) and size limits before Phase 2.

## Phase 2 `tool.after` and effects
Events `tool.after` with outcomes; effects `rewrite-output`, `add-context`. OpenCode v2 distinguishes `status: "completed"|"error"` in `execute.after`, so outcome is supported there (research/opencode-v2.md). Codex has `PostToolUse` only. Work = `EventSpec` entries, profile `events` entries, tests. No new classes expected; if a class must change, the design has an OCP flaw to fix first.
Acceptance: every cell marked supported in 01 has a fixture-backed golden or render test; every `U` cell has a failing-plan test.

## Phase 3 Prompt, session, turn events
`prompt.submit`, `session.start`, `turn.end` (+ `continue-turn`); then `session.end`, `compact.*` after fixtures. OpenCode v2: `session.hook("prompt")`, `ctx.event.subscribe` for session events (#44788 retest required), no blocking Stop. The generated OpenCode file dispatches multiple hooks from one `setup()` via profile template data. Acceptance as Phase 2.

## Phase 4 Permission and subagent events, other handler types
`permission.request` (OpenCode v2 `permission.hook("evaluate")` can set allow/ask/deny but is skipped for configured deny; #47356), `subagent.*` (OpenCode: tool named `subagent` plus child `session.created` with `parentID`). New handler types as new `HandlerSpec` variants with a `HandlerAdapter` registry, only where two clients support them; separate ADR per type. The `native` escape hatch stays out unless a new ADR accepts it.

## Phase 5 Plugin integration
Add `hook:block-dotenv-reads` to a bundled plugin; verify closure install of the hook plus its dependency skill/rule; update plugin check scripts if needed (`scripts/check-package.ts`).

## Optional follow-up plan (not scheduled): migrate existing kinds to `KindProjector`
Removes the per-kind `if` chain in `render.ts`. Separate plan, started only after Phase 1 proves the seam.

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| OpenCode v2 contract changes in a 2.x minor, or #50434 (local plugin cannot import `@opencode/plugin`) | Generated plugin stops loading | No runtime import; template is profile data; pin tested version; smoke 0.4; Q1 fallback to a v1 template |
| OpenCode hook bugs (#47356 `cd` commands skip `evaluate`, #51596 display shows pre-hook input, #56820 no resolved tool id) | False sense of enforcement | Docs state "guardrail"; pair `deny` hooks with declarative permission deny rules; per-tool fixtures |
| Claude/Codex reject extra or changed group fields | Hooks silently skipped | Emit only documented fields; fixture round-trip in 0.4 |
| Codex trust hash invalidates on update | User must re-review | Documented in notes; installer never touches `[hooks.state]` |
| `~/.codex` has both `config.toml` hooks and `hooks.json` | Warning, confusion | Q3; connect dry-run notes when the target layer has the other source |
| Runner crash on Codex fails open | Deny hooks bypassed | Documented limit; minimal tested runner |
| `GroupMerge` ownership by value breaks when a user reformats an owned group | False conflict | Compare parsed values, not bytes; require explicit `--update` |
| Extracting `EntryMerge` changes MCP behaviour | Regression in shipped feature | 6a is behaviour-preserving with unchanged tests as the gate |
| `render.ts` seam grows into a second engine | OO complexity | `ProjectionContext` stays read-only and narrow; migration of other kinds deferred and separate |
| Directive syntax insufficient for per-event output mapping | Pressure to add code in `src/` | Extend as generic directives only (ADR 0005); never client branches |
| Scope creep to 30+ Claude events | Large surface | Closed vocabulary in `EventCatalog`; additions only with fixtures |
| `render` purity broken by runner asset | Non-reproducible output | Runner injected as digest-recorded asset, in the item digest |
| Fixing existing harness-name violations changes CLI defaults | User-visible behaviour change | Q11; separate commit; CHANGELOG entry |

## Decisions (recorded from the user)

Answered by the user ("I like these") against the recommended answers:

- Q1 OpenCode v2. Decided earlier.
- Q2 `onUnsupported: skip` allowed, default `fail`, always emit a note. **Decided.**
- Q4 Bundled handler is a TypeScript capsule helper under `bundled/`. **Decided.**
- Q5 `CHANGELOG.md` and `ARCHITECTURE.md` are updated in the same change as each step. **Decided.**
- Q6 Runner lives in `src/runtime/`, shipped as a copied directory; module format confirmed in 0.6. **Decided.**
- Q7 `AGENTS.md` "six canonical definitions" becomes seven at Step 7. **Approved in principle**; the edit itself happens only when Step 7 runs.
- Q8 All three clients in the pilot, file mode first. **Decided.**
- Q9 `KindProjector` seam for hooks only; migrating other kinds is a separate optional plan. **Decided.**
- Q10 No `native` handler escape hatch; recorded as an ADR non-goal. **Decided.**
- Q11 Fix existing harness-name violations in Phase 0.2 as a separate commit. **Decided.**

Still open:

- Q3 Codex `.codex/hooks.json` versus `config.toml` `[hooks]`. Recommended: `hooks.json` for project scope; for global scope detect existing inline `[hooks]` and warn or pick TOML. Resolved by smoke 0.4.
