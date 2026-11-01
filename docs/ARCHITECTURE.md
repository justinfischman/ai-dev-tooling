# Architecture

Status: current. Verified against `src/` on 2026-10-22. Decisions behind this design are in
[adr/](adr/README.md); requirements are in [`project.devlang`](../project.devlang) and the definition kinds in [`composition.devlang`](../composition.devlang). Field-level formats are in
[definitions.md](definitions.md), command behavior in [cli.md](cli.md), lifecycle details in
[`src/README.md`](../src/README.md).

## 1. Purpose

`ai-dev-tooling` keeps one canonical collection of agent tooling (agents, skills, rules, MCP servers,
plugins, commands, hooks) and installs it into the native project or global configuration of a coding-agent
harness. It is a CLI and library (`package.json` `bin` = `dist/src/cli.js`; `exports` = `dist/src/lib/source.js`).

## 2. Context

```text
 collection root (bundled/ or local dir or Git URL)      src/harnesses/<name>.yaml   src/contracts/*.yaml
            |                                                        |                         |
            v                                                        v                         v
        loadSource  -->  Collection (typed, validated)  -->  render(selection, Harness)  <-- contracts validate
                                   |                                 |
                                   v                                 v
                             select (closure)                  Projection (files, configs, notes)
                                                                     |
                                              planInstall / planConnect / planUpdate / planRemove  --> Plan
                                                                     |
                                                       applyPlan: lock, preconditions, journal, atomic writes
                                                                     |
                                       artifact dir | connected project | direct project/global root
                                                           (each with .ai-dev-tooling/state/<harness>.yaml)
```

External inputs: a collection (never supplies profiles or contracts), the package-owned harness profiles and
contracts, and CLI arguments. Outputs: files and merged configuration entries under a chosen root. The tool never starts MCP
services, installs packages, runs plugin code or edits authentication or trust.

## 3. Module map

Dependency direction is `cli` -> `lib` -> (`models`, `hooks`, `definitions`, `contracts`, `harnesses` data); `hooks` imports only `definitions` and the shared type files (`types.ts`, `config-types.ts`); it never imports `lib` or `models`.

Initial bundled MCP descriptor owners are Bash, filesystem text reads and GitHub search; [source evidence](../plans/results/tool-schema-sources.md) records the supported primitive subset and pending live client mappings.

Tool names: the single catalog `src/contracts/tools.yaml` (generated typed `Tools` in `src/definitions/tools-catalog.ts`, per-client table in [tool-names.md](tool-names.md)) defines the shared built-ins; contract implementers use `$tools.<id>` references and the canonical envelope, never native names ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md)). `ToolRegistry` (`src/lib/tool-registry.ts`) merges three descriptor owners: the catalog, the tools a profile defines (`tools.defined`; identical duplicates accepted, conflicts rejected at profile load) and the `tools` of MCP definitions in the install closure; resolution, `tools --check`, `tool-names.md` and the hook runner's `hook.json` read it.

| Path | Responsibility |
|---|---|
| `src/cli.ts` | Argument parsing, command dispatch, JSON output. See [cli.md](cli.md). |
| `src/types.ts`, `src/config-types.ts` | Shared types: `Kind`, `EntityId`, `Collection`, `Selection`, `FileTransform`, `HarnessDefinition`, `Projection`; template types. |
| `src/definitions/` | One TypeScript interface per kind plus `Definition` union, base and JSON Schema types. |
| `src/contracts/` | YAML contracts: one per kind (layout + document schema), `harness.yaml`, `common.yaml`. See [src/contracts/README.md](../src/contracts/README.md). |
| `src/harnesses/` | YAML profiles for the supported harnesses. See [src/harnesses/README.md](../src/harnesses/README.md). |
| `src/hooks/` | Hook objects, injected and wired only in `src/hooks/index.ts`: `EventCatalog` of `EventSpec`s (the closed canonical event vocabulary; `tool.before`, `tool.after` (whose per-outcome native events come from the profile's `outcomes`), `prompt.submit`, `session.start`, `session.end`, `compact.before`, `compact.after`, `turn.end`, `permission.request` and `subagent.*`; effects include `allow`, valid only on `permission.request`; `KindProjector.checkSelection` runs cross-hook checks such as the allow/deny refusal driven by the profile's `denyPrecedence`), one `HookRule` class per cross-field rule, `HookValidator` (the only class `parseDefinition` calls for hooks), and the factories `createEventCatalog` and `createHookValidator`. `profile/` holds the read-only view of a profile's `hooks` block (`HookProfile`, `EventBinding`, `SelectorMapper`, `Matcher`) behind the `DirectiveEvaluator` interface, which `src/models/config-file-directive-evaluator.ts` implements with the existing `ConfigFile` directive engine; `Harness` builds the `HookProfile` (`hookProfile`). Profile parsing and validation are in `src/lib/harness-hooks.ts`. `projection/` is the seam between `render` and hooks: `KindProjector` and `ProjectorRegistry` (render consults the registry once per item before its per-kind branches; only `hook` has a projector), `OutputSink` and `ProjectionContext` (the narrow interfaces `render` implements so this directory never imports it), `CompatibilityPolicy` (`StrictCompatibility`, decorated by `SkipAwareCompatibility`), `HookRegistration`, `RegistrationBuilder` (one registration per native event of the requested outcome), `RunnerLocator`, the `HookEmitter` and `EmitterLookup` interfaces with `EmitterRegistry`, and `HookProjector`; wired by `createHookProjector` and `createProjectorRegistry`. `RunnerInstaller` (with `RunnerAssets`/`DirectoryRunnerAssets` and `RunnerConfigBuilder`) writes the compiled runner, a `package.json` and `hook.json` into `<resourceDirectory>/runner/`; `ConfigGroupEmitter` (`mode: config`: evaluates the profile group template through `HookProfile.evaluate` into a `ConfigOutput` with `merge: 'groups'`), `GeneratedFileEmitter` (`mode: file`: fills the profile template tokens, including the event's `snippet`) and `NullEmitter` (`mode: none`) are registered by `createEmitterRegistry`. `HookProjector` resolves `{path:}` tokens in the handler and adds the profile's `hooks.notes` (for example a trust-review remark) as a note per hook. `render` combines group outputs of several hooks that share a native file and section. See [src/hooks/README.md](../src/hooks/README.md). |
| `src/runtime/` | The portable hook runner, compiled to `dist/src/runtime/*.js` and copied as a unit into each installed hook (`<resourceRoot>/runner/`, next to `hook.json` and a `{"type":"module"}` `package.json`). Imports only itself and `node:` builtins (never `lib`, `hooks` or `models`; `tests/architecture.test.ts`). `HookRunner` composes `InputMapper` (native payload to canonical `Envelope`, driven by `hook.json` `input`), `ProcessHost`/`SpawnProcessHost` (argument vector, no shell, timeout and 64 KiB/8 KiB bounds), `DecisionParser` (exit 0 / 2 / JSON / error), `ErrorPolicy` (`FailOpen`, `FailClosed` from `onError`) and `OutputMapper` (canonical `Decision` to native stdout/exit code, driven by `hook.json` `output`); `compose.ts` is its composition root and `run.ts` the entry point. See [src/runtime/README.md](../src/runtime/README.md). |
| `src/models/` | `ConfigFile` (document, references, template handlers, `deriveValue`), `HarnessFile`, `AgenticDevItemFile` subclasses, and the loaded `Harness` and `AgenticDevItem` objects. |
| `src/lib/` | Loading, selection, rendering, installation, storage, usage, profile discovery (`harness-names.ts`). See [src/lib/README.md](../src/lib/README.md). |
| `bundled/` | The shipped canonical collection. See [bundled/README.md](../bundled/README.md). |
| `scripts/` | Build and package-check programs. See [scripts/README.md](../scripts/README.md). |
| `tests/` | Node test runner suites and golden output. See [tests/README.md](../tests/README.md). |

## 4. Runtime flows

### Load

`loadSource(directory)` (`src/lib/source.ts`) requires a real directory, rejects collections that contain
non-empty `harnesses`, `harness` or `contracts` folders, then for each kind walks the contract's package directory,
validates the layout (`validateLayout`), parses the YAML entrypoint against its contract (`parseDefinition`) and
builds an `AgenticDevItem` with its owned resources and digest. It then checks that every dependency exists, that
each agent's `preloadSkills` entries are declared skill dependencies, and that Markdown links and icon references
resolve to resources the item may use. `withSource` handles local roots and Git URLs; a Git source is cloned to a
disposable checkout with hooks disabled (`core.hooksPath=/dev/null`) and submodules not fetched.

### Select

`select` (`src/lib/selection.ts`) expands `kind:name` selectors, quoted wildcards or `--all`, then visits
`item.dependencies` depth-first, pushing each item after its dependencies; visited items are skipped so cycles end.
`definitionDependencies` (`src/lib/contracts.ts`) supplies the dependency list: explicit `dependencies`, plugin
`components`, a command's `agent`, the MCP server of each `mcp:` agent tool, and `{path:<folder>/<name>/...}` references in an MCP transport or a hook handler's `command`/`args`. The folder is mapped to a kind from each loaded contract's `directory:` (the function is async for that reason); unknown folders are ignored and a hook's own folder is not a dependency.

### Render

`render(selection, harness, destination)` (`src/lib/render.ts`) is a pure function from a validated selection and
a `Harness` to a `Projection` of directories, files, configuration entries and notes. For each item it writes a
byte-identical canonical YAML copy at the profile's `canonicalPath`; derives native files from the profile's
`transforms` through `ConfigFile.deriveValue`; rewrites relative Markdown links to the installed location of
the target resources; resolves `{path:...}` actions to destination paths; and merges MCP entries into the profile's
configuration file. Output collisions and writes into `.ai-dev-tooling/` fail.

### Plan and apply

`planInstall`, `planRemove`, `planConnect` and `planUpdate` (`src/lib/installation.ts`) build a `Plan`: the next
`Installation` state, a list of `Change` records (before/after bytes and modes), conflicts and notes. `planSnapshot`
compares the intended outputs with recorded ownership; edited managed files, blocks or configuration entries become
conflicts. The CLI (`finish` in `src/cli.ts`) sets exit code 2 on conflicts, otherwise `applyPlan` calls `commit`
(`src/lib/storage.ts`), which takes an exclusive lock, checks byte and mode preconditions, writes atomically through a rollback journal and rolls back on failure.
`recoverInstallation` finishes or reverts an interrupted transaction.

### Modes and scope

`Installation.mode` is `artifact`, `connected` or `direct`; `scope` is `project` or `global`. The scope selects
the profile's root and `pathMappings` (`Harness.installationRoot`). State is per harness in `.ai-dev-tooling/state/<harness>.yaml`
with `schemaVersion: 4` ([ADR-0016](adr/0016-per-harness-install-state.md)); lock and journal stay per root. A legacy `state.yaml` (schema 3)
is migrated on the next write of the same harness; other versions are rejected. The shared `AGENTS.md` block is composed from every
state's rule sections (`src/lib/instruction-block.ts`). `connect` copies an artifact snapshot into a target
(it refuses when the artifact directory has local modifications); `status --check-updates` re-reads recorded
sources and compares digests; `usage` reads session transcripts as described by the profile's `usage` block.

## 5. Invariants

1. **Harness-agnostic core.** Harness facts live only in profile YAML ([ADR-0002](adr/0002-harness-agnostic-core.md)).
   `--harness` is required (no default), help text names no harness, reserved metadata key prefixes come from
   `harnessNames()` (`src/lib/harness-names.ts`), and `tests/harness-agnostic.test.ts` forbids profile names in `src/**/*.ts`.
2. **One canonical definition per item**, in one of seven kinds (`KINDS` in `src/types.ts`, the single source for every TypeScript kind list), with a YAML entrypoint, TypeScript interface and contract
   ([ADR-0003](adr/0003-six-canonical-definitions.md) records the original six; `hook` is the seventh, see [ADR-0012](adr/0012-hooks-as-seventh-kind.md)).
3. **Native output is generated** and each harness also receives the byte-identical canonical copy
   ([ADR-0006](adr/0006-native-output-is-generated.md)).
4. **Closure install.** Selecting an item installs everything it depends on; removal prunes orphans
   ([ADR-0004](adr/0004-dependency-closure-and-capability-groups.md)).
5. **Collections cannot override** contracts or profiles (`loadSource`, `loadHarness`).
6. **No execution during install.** Source code, MCP servers, hooks and package installers are not run.
7. **Ownership before overwrite.** Only managed files, blocks and entries are replaced or deleted; unmanaged files are never adopted.
8. **Strict TypeScript only** ([ADR-0009](adr/0009-typescript-only-strict.md)).

## 6. Build and verification

`npm run build` runs `tsc` and `scripts/build-assets.ts`, which removes orphan emitted files, copies contracts and profiles into `dist/src/`, copies compiled bundled helpers next to their sources, marks the CLI executable and copies `src/README.md`. `npm run check` runs type checking, package/profile coverage, isolated install/idempotence/remove and recorded native-profile/source checks, then verifies both generated tool artifacts. `npm test` builds and runs the synthetic unit suites under `dist/tests/`, including the single synthetic golden and a boundary guard against real-profile/payload dependencies ([ADR-0019](adr/0019-synthetic-unit-tests-and-profile-validation.md)). There is no CI workflow in the repository.

The synthetic install-to-runner check in `tests/hook-projection.test.ts` installs a hook with an MCP dependency into a temporary root, reads the copied runner configuration, and verifies descriptor isolation and canonical translation/rewrite.

## 7. Out of scope

- Running or configuring MCP services, authentication, project trust.
- Native plugin runtime hooks and marketplace registration (plugins are portable bundles).
- Automatic or background update checks.
- Migration of installation state older than schema 3 (schema 3 migrates to per-harness schema 4).


Generic MCP argument mapping supports `tools.mcp.io.inputRoot: ["$"]` (or paths to wrapped argument objects). The runner reads only each operation's declared fields, with explicit `input` field mappings taking precedence. A required unmapped or absent field makes the side opaque; rewrite planning requires all required result fields to be mapped.

Tool io paths may select one array with `blocks[*].value` (equivalently `blocks.*.value`): string leaves join with a newline. Rewriting replaces the first matching block's string and removes subsequent matching string blocks, preserving nonmatching content, the first block's other fields and outer metadata. A joined rewrite requires an original matching block; it cannot synthesize an unknown native block format. Redundant mapped paths are kept consistent.

`check-package` accepts a named or external profile and validates it through temporary install/idempotence/remove operations via `scripts/profile-install-check.ts`; the default `npm run check` checks every bundled profile. Tests cover the checker with invented profile data through `fakeHarness`.

Golden rendering uses one invented profile (`tests/golden/synthetic.json`); adding a real profile requires script validation, not a new golden. The replacement was reviewed and approved on 2026-11-01. Other legacy real-profile tests remain tracked by the fake-profile migration plan.

Owner-defined tool shapes and registry behavior are recorded in [ADR-0018](adr/0018-tool-shapes-belong-to-their-owners.md), which supersedes the catalog-only ownership part of ADR-0017.

Contract-preservation and hook-profile suites now use explicit synthetic format, activation and selector variants. `assertCanonicalAnnotations` accepts profile names as data so its reserved-prefix behavior is tested without naming a shipped profile.

CLI `main` and installation planning/status operations accept an optional `ProfileProvider` (`list`, `load`), defaulting to `packageProfiles`. The same provider flows through connect, updates, status and cross-profile rule rendering; tests inject `fakeProfiles` so discovery and lifecycle behavior can be checked without client YAML. This is an API seam, not a new CLI installation flag.

Synthetic lifecycle tests bind installation functions through `installationWith(fakeProfiles(...))`; CLI subprocess tests run `tests/fixtures/cli.ts` against the same production `main` function. Renderer checks explicitly construct Markdown/TOML/JSON, transport, resource and activation shapes. Actual CLI entrypoint/package behavior remains covered by packaging validation.

Recorded native-profile payload regressions run as CLI validation from `scripts/profile-checks/` during the default `npm run check`; their assertions are preserved. The typed runner reports the number executed and cleans temporary roots on success/failure. Generic behavior remains in synthetic unit suites. Explicit named/external profile checks perform schema, tool coverage and isolated installation validation; the additional historical native-fixture matrix is package-specific.

CLI module entrypoint detection treats a non-file host argument as an import, so a packed package can expose `main` to a programmatic host without executing dispatch or throwing during import. The offline package check exercises that path with a supplied synthetic profile.

`source-neutrality.ts` is a pure scanner over caller-supplied patterns and justified exceptions. Actual native constraints belong to CLI profile checks; unit tests use invented patterns. Profile-name guards enumerate filenames only and do not open real profiles. Packed tests verify every compiled source module has a source file, preventing stale modules from shipping.

A declared io side for a catalog or profile-defined tool must map every required canonical field; optional fields may be omitted, and an unsupported side stays explicitly unmapped/opaque. Generic MCP mappings are checked against each operation at translation/rewrite planning time.

The OpenCode Read result mapping is live-verified on 2.2.5: canonical `text` reads raw file content, while rewrites update both raw content and formatted display text. Sanitized payload/rewrite evidence lives in `plans/results/` and is exercised by a default-package CLI regression. The OpenCode Grep mapping also translates display text and removes stale structured matches/counts via `resultOmit`; generic MCP mappings still await live verification.

Tool io mappings may declare `resultOmit: [structured, metadata.count]`. After a nonempty canonical result rewrite, the runner removes those existing object properties from its cloned native result so stale structured copies do not survive a text replacement. Observe-only translation and empty decisions leave the native value untouched. A result mapping is required; omission paths cannot overlap mapped result paths, address the root/arrays, or contain prototype keys. The option applies to catalog tools, client-defined tools and generic MCP mappings. Profiles must verify client acceptance of this reduced native result shape live.

OpenCode delegation is also live-verified on 2.2.5: canonical response text reads `output.output`; rewrites update raw and formatted display copies while retaining session/status metadata. The native CLI check replays sanitized evidence. MCP and remaining client mappings are still pending.

ADR-0020 supersedes shared payload normalization: the approved target keeps canonical identity with native JSON payloads and consumer-owned adapters. Runtime implementation is pending in the identity/native-payload plan; existing version-2 descriptions above describe the current baseline.
