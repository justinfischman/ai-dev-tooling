# 04 Object design (SOLID / OOP, harness-agnostic)

Status: Draft. Supersedes the "where the code goes" parts of `02-canonical-design.md` sections 3, 4, 6 and 7. The *shape* of `HOOK.yaml`, the profile `hooks` block, the envelope and the decision protocol in 02 stay valid; this file says which objects implement them.

Grounding: `src/` was re-verified on 2026-10-20 (see "Verified facts" at the end). House constraints applied to every class below: strict TypeScript, no `any`, constructor injection only, no mutable module state, <= ~300 lines, <= ~10 public methods, <= 7 constructor parameters, <= 3 inheritance levels, interfaces defined before implementations, `private` by default (`docs/` rules in `~/.claude` design standards).

## 1. The one rule that keeps this agnostic

`src/` knows **modes, events, effects, selectors and handlers**. It never knows **Claude Code, Codex or OpenCode**. A client is a YAML profile. Any difference between clients must be expressible as one of:

1. a profile **value** (native event name, matcher mapping, path, template text), or
2. a profile **discriminator** that selects among generic strategies (`hooks.mode: config | file | none`, `merge: entries | groups`).

If a difference cannot be expressed that way, the answer is a new generic strategy class plus a new discriminator value, never an `if (profile.name === ...)`.

Enforcement (all automated, see phase 0 and 1):

- `tests/harness-agnostic.test.ts` scans `src/**/*.ts` for the names of every profile found in `src/harnesses/` (names come from the directory listing, not a constant) and fails on any hit outside an explicit, shrinking allowlist.
- A **fourth, synthetic profile** (`tests/fixtures/profiles/synthetic.yaml`, invented native names, config mode and file mode variants) runs the full render and install suite. If the code passes for a client it has never heard of, it is agnostic by construction.
- Golden files for the three real profiles prove the real mappings.

## 2. Objects (what they are, what they own, what they do)

Order follows the required reasoning: objects first, behaviour as collaboration.

### 2.1 Definition side (data, no behaviour that needs I/O)

| Object | Kind | Owns | Does | Must not know |
| --- | --- | --- | --- | --- |
| `HookDefinition` (`src/definitions/hook.ts`) | interface extending `DefinitionBase<'hook'>` | events, selector, effects, handler, onUnsupported | pure data | anything about clients or rendering |
| `HandlerSpec` | discriminated union (`type`) | handler fields per type (`command` only in v1) | pure data | how a client runs it |
| `EventSpec` | readonly value object | one canonical event: name, effects it may ever carry, whether it takes a tool selector | `allows(effect)`, `acceptsSelector()` | profiles |
| `EventCatalog` (`src/hooks/vocabulary/event-catalog.ts`) | class, single instance injected | the closed list of `EventSpec`s (the allowed-effect table from 02 section 2) | `get(name)`, `names()` | profiles, files |

`EventCatalog` is the only place the canonical vocabulary lives. Adding `prompt.submit` later is one new `EventSpec` entry (Open/Closed: data registration, no edits to validators or emitters).

### 2.2 Validation (one rule per class)

| Object | Responsibility |
| --- | --- |
| `HookRule` (interface) | `check(def: HookDefinition): string[]` returns messages, empty means ok |
| `EventKnownRule`, `EffectsAllowedForEventRule`, `SelectorMatchesEventRule`, `ToolsNonEmptyRule`, `OutcomeOnlyOnToolAfterRule`, `NoSecretLiteralRule` | one rule each; the first three take `EventCatalog` |
| `HookValidator` | holds `HookRule[]` (injected), runs all, aggregates; the only class `parseDefinition` calls |

Adding a rule = adding a class and one registration in the composition root. `parseDefinition` stays unchanged except for one delegation line for kind `hook`.

### 2.3 Profile side (what a client supports; pure data wrappers)

| Object | Owns | Does |
| --- | --- | --- |
| `HookProfile` (`src/hooks/profile/hook-profile.ts`) | parsed `hooks` block of one harness: `mode`, `resourcePath`, `notes`, map of `EventBinding` | `mode()`, `binding(event)` (undefined when unsupported), `resourcePath()` |
| `EventBinding` | one event's native name, supported effects, selector mapping, input/output mapping templates | `supports(effect)`, `nativeName()`, `selectorMapper()` |
| `SelectorMapper` | the `$map`/`$else` directive data for tools | `matcherFor(selector): Matcher`, delegating to the existing `ConfigFile` directive engine (`$from`, `$map`, `$key`, `$else`); it never re-implements directives |
| `Matcher` | value object: `all` or a resolved native expression string | `isAll()`, `text()` |

`HookProfile` is built by `Harness` (`src/models/harness.ts`) from the profile document; it is a read-only view, so profiles stay the single source of client knowledge.

### 2.4 Projection (definition + profile -> outputs)

| Object | Responsibility |
| --- | --- |
| `CompatibilityPolicy` (interface) + `StrictCompatibility` | decides, for one `HookDefinition` against one `HookProfile`, a `CompatibilityResult`: `supported`, or `unsupported(reason)`. Pure, no output side effects. |
| `SkipAwareCompatibility` (decorator over any `CompatibilityPolicy`) | turns `unsupported` into `skipped(note)` when `def.onUnsupported === 'skip'` (decorator keeps `StrictCompatibility` ignorant of skipping: SRP/OCP) |
| `HookRegistration` (value object) | the resolved fact "run this on native event X with matcher M, timeout T, command line C" |
| `RegistrationBuilder` | builds `HookRegistration[]` from a definition, binding and runner location; one per (event); no I/O |
| `HookEmitter` (interface) | `emit(reg: HookRegistration[], ctx: EmitContext): void`, writing only through `OutputSink` |
| `ConfigGroupEmitter` | `mode: config`: produces a `ConfigOutput` with `merge: 'groups'` from the profile's group template |
| `GeneratedFileEmitter` | `mode: file`: renders the profile's text template and writes through `OutputSink.addFile` |
| `NullEmitter` | `mode: none`: never reached, because compatibility already failed; present so lookup is total (Null Object) |
| `EmitterRegistry` | `Map<HookMode, HookEmitter>` injected; `forMode(mode)`; the only place a mode string is resolved to behaviour |
| `OutputSink` (interface, implemented by `render()`'s existing helpers) | `addFile(path, content, opts)`, `addConfig(output)`, `addNote(text)`; hides `render.ts` internals so `src/hooks/` never imports `render.ts` (no cycle, DIP) |
| `HookProjector` | implements `KindProjector` (below); collaborates: `CompatibilityPolicy`, `RegistrationBuilder`, `EmitterRegistry`; contains no branching beyond "supported / skipped / unsupported" |

Liskov: every `HookEmitter` accepts the same inputs, never throws for a registration that passed compatibility, writes only through `OutputSink`, and is idempotent for equal input. A contract test (`tests/hooks/emitter-contract.test.ts`) runs the same assertions against every registered emitter, including a test double.

### 2.5 Kind extension seam (Open/Closed for `render()`)

`render()` today is one function with `if (entity.definition.kind === ...)` branches (verified: `src/lib/render.ts` 13-16, 23, 30, 45, 112, 117, 127, 138, 145). Adding a hook branch there would deepen that pattern.

Pilot decision (Q9): introduce the smallest seam, and use it only for `hook`:

```ts
export interface KindProjector {
  readonly kind: Kind;
  project(entity: EntityPackage, ctx: ProjectionContext, sink: OutputSink): void;
}
export class ProjectorRegistry { constructor(projectors: KindProjector[]); find(kind: Kind): KindProjector | undefined }
```

`render()` gains one early step: `const projector = registry.find(kind); if (projector) { projector.project(...); continue; }`. The existing kinds keep their current branches, untouched. Migrating them to projectors is a separate, optional refactor with its own plan; the pilot proves the seam first (pilot-before-broad rule). `ProjectionContext` is a narrow read-only view (profile, resolved path map, runner location, `notes` accessor), not the whole render closure.

### 2.6 Install and merge (ownership of config registrations)

Verified: config ownership today is `ConfigOwnership {kind:'config', path, format, section, entries: DataMap}`, merged per top-level key under a dotted `section`, compared with `stable()` and edited per key with `jsonc-parser` `modify` (`src/lib/installation.ts` 18, 145, 158-161, 228-231, 257-259). That works for maps (MCP servers) and **cannot** own individual elements of an array (user and installer groups share `hooks.PreToolUse`).

| Object | Responsibility |
| --- | --- |
| `ConfigMergeStrategy` (interface) | `plan(doc, owned, desired): MergePlan` (`add`, `unchanged`, `conflicts`), `apply(plan): edits`, `remove(owned): edits`. Edits are `jsonc-parser` edits so unrelated bytes are untouched. |
| `EntryMerge` | current behaviour extracted verbatim from `installation.ts` (map keys). Behaviour-preserving extraction is its own commit with the existing tests as proof. |
| `GroupMerge` | element-level ownership for `Record<key, Group[]>`: owned group identity is its `stable()` value, the same technique already used; no marker field is injected into native config; update = remove old owned groups then add current; modified owned group or unmanaged duplicate = conflict with the existing message texts; uninstall removes only owned groups and prunes empty arrays and empty sections |
| `MergeStrategyRegistry` | `Map<'entries'\|'groups', ConfigMergeStrategy>`; `ConfigOutput.merge` selects (default `entries`, so existing records and state files remain valid) |
| `ConfigInstaller` | existing install code retargeted to ask the registry for a strategy; owns I/O and change-record writes (`storage.ts`), not merge logic |

Persisted state: `ConfigOwnership.entries` is already `DataMap`, which can hold arrays, so groups fit. The new optional `merge` field defaults to `entries` on read. Phase 0 confirms against the schemaVersion 3 state parser (`installation.ts` ~102-104) whether adding an optional field needs a schema bump or only a parser change; this is recorded in the ADR.

### 2.7 Runtime runner (the portable handler host)

Runs in the user's session, outside the installer; must be dependency free after build. It is the only command any client registers, so quoting, timeouts, output bounds and fail-open/closed policy are implemented once.

| Object | Responsibility |
| --- | --- |
| `RunnerConfig` | parsed `hook.json` mapping file (templates only; contains the profile name as inert data for `envelope.harness`) |
| `InputMapper` | native payload -> canonical `Envelope`, driven by the mapping templates |
| `Envelope` / `Decision` | typed value objects with `schemaVersion: 1` and a parser/serialiser each |
| `ProcessHost` (interface) + `SpawnProcessHost` | start a process with an argument vector (no shell), enforce timeout and stdout/stderr bounds, return `ProcessResult`. The interface is the test seam (fake host in tests). |
| `DecisionParser` | handler `ProcessResult` -> `Decision` (exit 0/2, JSON, malformed) |
| `ErrorPolicy` (interface) + `FailOpen` + `FailClosed` | what a handler error means; chosen from `onError` data (Strategy) |
| `OutputMapper` | `Decision` -> native stdout/exit code from templates |
| `HookRunner` | composes the above in a fixed 5-step pipeline and returns an exit code; contains no parsing or policy itself |

No class here mentions a client; native shapes arrive only as templates in `hook.json`.

### 2.8 Composition root

`src/hooks/index.ts` exports `createHookProjector(deps)` and `createHookValidator(catalog)` and is the single place that wires concrete classes (`new EventCatalog(...)`, rule list, emitter map). Everything else receives interfaces. `cli.ts`/`render.ts`/`contracts.ts` call these factories; no other file instantiates a hook class.

## 3. Interaction summary

```
parseDefinition --(kind hook)--> HookValidator --> [HookRule...] --uses--> EventCatalog
render --> ProjectorRegistry --> HookProjector
              HookProjector --> CompatibilityPolicy(SkipAware(Strict)) --reads--> HookProfile/EventBinding
              HookProjector --> RegistrationBuilder --uses--> SelectorMapper (ConfigFile directives)
              HookProjector --> EmitterRegistry --mode--> ConfigGroupEmitter | GeneratedFileEmitter
              emitters --> OutputSink (implemented by render)
install/connect --> ConfigInstaller --> MergeStrategyRegistry --> EntryMerge | GroupMerge
client session --> `node runner.js` --> HookRunner --> InputMapper, ProcessHost, DecisionParser, ErrorPolicy, OutputMapper
```

Allowed dependency direction: `definitions` <- `hooks/*` <- `lib/render|contracts` ; `hooks/*` imports only interfaces from `lib` through `OutputSink`/`ProjectionContext`; `runtime/*` imports nothing from `lib`, `hooks` or `models`. Cycles are test-checked (`tests/architecture.test.ts` scanning import paths).

## 4. SOLID audit (design-time checklist; re-run at phase review)

| Principle | How the design meets it | Verification |
| --- | --- | --- |
| S | One responsibility per class (rules, mapper, builder, emitter, strategy, host); `HookRunner` and `HookProjector` only compose | review against the size limits above; no class > 300 lines |
| O | New event = `EventSpec`; new rule = class; new mode = emitter + registry entry; new merge = strategy; new kind = `KindProjector` | adding a synthetic mode in a test needs zero edits to existing classes |
| L | Emitter, strategy and `ErrorPolicy` contract suites run against every implementation and a test double | `emitter-contract`, `merge-contract`, `error-policy-contract` tests |
| I | `HookRule`, `HookEmitter`, `OutputSink`, `ProcessHost`, `CompatibilityPolicy` each expose 1-3 methods | method count check in review |
| D | Services receive interfaces; only the composition root names concretes; `hooks` never imports `render.ts` | `architecture.test.ts` import-direction check |

## 5. What is deliberately not in the pilot

- **`native` handler escape hatch** (arbitrary client-code snippet in a definition): not in v1. It would put client knowledge into canonical definitions. Extension path if ever needed: new `HandlerSpec` variant + `HandlerAdapter` registry keyed by a profile-declared capability, with its own ADR. Recorded as non-goal in the ADR.
- `http`, `mcp_tool`, `prompt`, `agent` handlers (01 section 2).
- Migrating existing kinds to `KindProjector` (Q9).
- Subagent-scoped and plugin-native hook files (02 section 5).

## Verified facts (2026-10-20, from `src/`)

- Folder for a kind comes from `directory:` in `src/contracts/<kind>.yaml` (used at `src/lib/source.ts:54-56`); `kindFolder` in `src/types.ts:8` is unused. Hook contract sets `directory: hooks`.
- The kind list is hard-coded in three more places besides `KINDS`: `src/lib/selection.ts:10`, `src/contracts/common.yaml:12` (id pattern), and the `{path:(agents|skills|rules|commands|mcp)/...}` regex in `src/lib/contracts.ts:138` (has no `plugins` or `hooks`, converts folder to kind with `slice(0,-1)`).
- Hook plumbing also touches `src/lib/harness.ts:10` (`contentKinds`), `:76-89` (`advisoryFields` loops `KINDS`), `src/types.ts:61,63` (`Record<Kind,...>` and `transforms: Record<Exclude<Kind,'plugin'|'mcp'>,...>` force a `transforms.hook` or a type change), `src/definitions/index.ts:11,17-22` (union and exhaustive `instructionsFor` switch), `src/lib/authoring.ts:25-30` (scaffold switch), `src/cli.ts:132`.
- `src/models/` already uses classes (`ConfigFile`, `Harness`, `AgenticDevItem`, template subclasses); `src/lib/` is functions. New hook code uses classes under `src/hooks/` and `src/runtime/`, consistent with `models/`.
- `scripts/build-assets.ts` only copies and chmods `bundled/**` capsule helpers and `cli.js`; `src/runtime/*` compiles to `dist/src/runtime/*.js` and ships under `package.json` `files: dist/src`.
- Existing harness-name violations in `src/`: `src/cli.ts:34,38,109`, `src/lib/contracts.ts:119`; also `scripts/check-package.ts:10`. These must be cleared before the agnostic test can be strict (plan phase 0).
