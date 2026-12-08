# Architecture

Status: current. Verified against `src/` on 2026-12-02 (six kinds, no installer hooks: [ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md)). Decisions behind this design are in
[adr/](adr/README.md); requirements are in [`project.devlang`](../project.devlang) and the definition kinds in [`composition.devlang`](../composition.devlang). Field-level formats are in
[definitions.md](definitions.md), command behavior in [cli.md](cli.md), lifecycle details in
[`src/README.md`](../src/README.md).

## 1. Purpose

`ai-dev-tooling` keeps one canonical collection of agent tooling (agents, skills, rules, MCP servers,
bundles, commands) and installs it into the native project or global configuration of a coding-agent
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
services, installs packages, runs plugin code, manages native hooks or edits authentication or trust.

## 3. Module map

Dependency direction is `cli` -> `lib` -> (`models`, `definitions`, `contracts`, `harnesses` data).

MCP providers supply operation schemas at runtime; installer definitions configure transport and dependencies without mirroring those schemas.

Tool names: the shared identity catalog `src/contracts/tools.yaml` generates typed `Tools` references; profiles add client-owned identities and native name/context mappings. `ToolRegistry` aggregates identity descriptions only. MCP operations resolve through server/operation references and profile name templates; providers own their schemas. See ADR-0020 and [tool-names.md](tool-names.md).

| Path | Responsibility |
|---|---|
| `src/cli.ts` | Argument parsing, command dispatch, JSON output. See [cli.md](cli.md). |
| `src/types.ts`, `src/config-types.ts` | Shared types: `Kind`, `EntityId`, `Collection`, `Selection`, `FileTransform`, `Projection`; template types. |
| `src/definitions/` | One TypeScript interface per kind plus `Definition` union, base and JSON Schema types. |
| `src/contracts/` | YAML contracts: one per kind (layout + document schema), `harness.yaml`, `common.yaml`. See [src/contracts/README.md](../src/contracts/README.md). |
| `src/harnesses/` | YAML profiles for the supported harnesses. See [src/harnesses/README.md](../src/harnesses/README.md). |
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
`definitionDependencies` (`src/lib/contracts.ts`) supplies the dependency list: explicit `dependencies`, bundle
`components`, a command's `agent`, the MCP server of each `mcp:` agent tool, and `{path:<folder>/<name>/...}` references in an MCP transport. The folder is mapped to a kind from each loaded contract's `directory:` (the function is async for that reason); unknown folders are ignored.

### Render

`render(selection, harness, destination)` (`src/lib/render.ts`) is a pure function from a validated selection and
a `Harness` to a `Projection` of directories, files, configuration entries and notes. For each item it writes a
byte-identical canonical YAML copy at the profile's `canonicalPath`; derives native files from the profile's
`transforms` through `ConfigFile.deriveValue`; rewrites relative Markdown links to the installed location of
the target resources; appends the canonical contract block only when an output sets `contract: embed` (default `omit`; the legacy `embedContract` key is adapted to it for `schemaVersion: 1` profiles), then dependency links; resolves `{path:...}` actions to destination paths; and merges MCP entries into the profile's
configuration file. The renderer holds no kind names: outputs go through the `file`, `aggregate` and `merge` sinks, and values come from registered binding providers. Output collisions ("Harness sink collision", "Harness config collision") and writes into `.ai-dev-tooling/` fail. The profile model, coverage derivation, `profile-checker.ts` and the `schemaVersion: 1` deprecation are recorded in [ADR-0023](adr/0023-generic-render-transforms.md); its backlog (migrate `codex.yaml` to v2, then delete the legacy adapter) is the open follow-up.

The renderer reads only the profile's internal model (`Harness.model`, a `ProfileModel` of `src/models/transform-model.ts`); it holds no kind
names. For each item it selects the entry body (`ResolvedEntry.select`), registers logical paths in a `PathRegistry` (`src/lib/path-registry.ts`),
and writes each output through a sink (`src/lib/sinks.ts`): `FileSink` (collision checks), `AggregateSink` (sections of one managed file, plus one index section per heading) and
`MergeSink` (entries merged into a config section). Bindings come from registered providers (`src/lib/binding-providers.ts`); `grantsOf`
reads `grants` from any definition that carries them. `ProfileModel.forScope` relocates every template generically.

### Profile model and extensions

`src/lib/profile-loader.ts` turns a profile file into a `LoadedProfile` (`parseProfile`): the `ProfileModel` the renderer reads plus the kind-independent `ProfileSections` (scopes, usage, tools, advisory fields; `src/lib/profile-sections.ts`). `parseProfileModel` and `loadProfileModelFile` return the model alone. `Harness` is built from a `LoadedProfile`, so schemaVersion 1, 2 and mixed files all load through `loadHarness`/`loadHarnessFile`. A profile
may extend another and import presets: `resolveExtensions` (`src/lib/extensions.ts`) merges parent profile, imported presets in order,
then the profile itself with `LayerMerge` (`src/lib/profile-merge.ts`: maps merge by key, lists and scalars replace,
`{ $remove: true }` deletes a lower key), before contract validation, so coverage checks see the merged result. `extends:` and `import:`
resolve only ids held by the `ExtensionRegistry`: package profiles and presets register on first use, a profile also registers the
`presets/` folder beside it, and `--register-profile|--register-preset|--register-kind <file>` add others by path (see [cli.md](cli.md)). Presets
carry only `schemaVersion`, `name`, `import`, `sinks` and `transforms` and cannot extend; built-in kinds cannot be replaced by a kind contract.
`src/lib/legacy-profile-adapter.ts` is the only place that parses and maps schemaVersion 1 entries (`entryShape`, `legacyTransform`, `legacyMcp`, `legacyBundle`) onto the same model, so both versions render through one path.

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
2. **One canonical definition per item**, in one of six kinds (`KINDS` in `src/types.ts`, the single source for every TypeScript kind list), with a YAML entrypoint, TypeScript interface and contract
   ([ADR-0003](adr/0003-six-canonical-definitions.md) records the original six. The seventh kind, `hook` ([ADR-0012](adr/0012-hooks-as-seventh-kind.md)), was removed by [ADR-0021](adr/0021-six-kinds-bundles-no-installer-hooks.md), and `plugin` was renamed `bundle`).
3. **Native output is generated** and each harness also receives the byte-identical canonical copy
   ([ADR-0006](adr/0006-native-output-is-generated.md)).
4. **Closure install.** Selecting an item installs everything it depends on; removal prunes orphans
   ([ADR-0004](adr/0004-dependency-closure-and-capability-groups.md)).
5. **Collections cannot override** contracts or profiles (`loadSource`, `loadHarness`).
6. **No execution during install.** Source code, MCP servers and package installers are not run. User-owned native hooks are never interpreted, adopted or deleted.
7. **Ownership before overwrite.** Only managed files, blocks and entries are replaced or deleted; unmanaged files are never adopted. An unmanaged config entry whose content is identical to the entry the installer would write is adopted (it becomes owned and removable); a differing one is a conflict.
8. **Strict TypeScript only** ([ADR-0009](adr/0009-typescript-only-strict.md)).

Skills and rules may lend tools to selected agents through `grants` ([ADR-0022](adr/0022-skills-and-rules-grant-tools.md)): `effectiveTools` merges them into `$agent.TOOLS[]` at render time (only items of the kind whose contract sets `grantTarget: true`, read by `grantTargetKind()` and held on `Harness.grantTarget`, receive grants) a grant may target `*`, agent names, or `@dependents` (agents that directly depend on the granter, through bundles but not through other skills; [ADR-0024](adr/0024-dependents-grant-target.md)), and `definitionDependencies` adds the granted MCP servers to the granter's closure.

## 6. Build and verification

`npm run build` runs `tsc` and `scripts/build-assets.ts`, which removes orphan emitted files, copies contracts and profiles into `dist/src/`, copies compiled bundled helpers next to their sources, marks the CLI executable and copies `src/README.md`. `npm run check` runs type checking, package/profile coverage, isolated install/idempotence/remove and recorded native-profile/source checks, then verifies both generated tool artifacts. `npm test` builds and runs the synthetic unit suites under `dist/tests/`, including the single synthetic golden and a boundary guard against real-profile/payload dependencies ([ADR-0019](adr/0019-synthetic-unit-tests-and-profile-validation.md)). There is no CI workflow in the repository.

`tests/bundle-migration.test.ts` covers legacy rejection before any write, nested bundle closure, update/remove reachability and user-owned native hooks coexisting with install, update and remove.

## 7. Out of scope

- Running or configuring MCP services, authentication, project trust.
- Native hooks, plugin packages and marketplace registration (bundles are portable component compositions; hooks belong to the consumer).
- Automatic or background update checks.
- Migration of installation state older than schema 3 (schema 3 migrates to per-harness schema 4).



`check-package` accepts a named or external profile and validates it through temporary install/idempotence/remove operations via `scripts/profile-install-check.ts`; the default `npm run check` checks every bundled profile. It also renders every bundled item per profile (`src/lib/tool-allowlist.ts`), prints each tool-bound field's size and fails when an item that carries tools renders that field empty. Tests cover the checker with invented profile data through `fakeHarness`.

Golden rendering uses one invented profile (`tests/golden/synthetic.json`); adding a real profile requires script validation, not a new golden. The replacement was reviewed and approved on 2026-11-01. Other legacy real-profile tests remain tracked by the fake-profile migration plan.

Shared payload normalization from ADR-0018 is superseded by ADR-0020; the registry now aggregates identities only.

Contract-preservation suites now use explicit synthetic format, and activation variants. `assertCanonicalAnnotations` accepts profile names as data so its reserved-prefix behavior is tested without naming a shipped profile.

CLI `main` and installation planning/status operations accept an optional `ProfileProvider` (`list`, `load`), defaulting to `packageProfiles`. The same provider flows through connect, updates, status and cross-profile rule rendering; tests inject `fakeProfiles` so discovery and lifecycle behavior can be checked without client YAML. This is an API seam, not a new CLI installation flag.

Synthetic lifecycle tests bind installation functions through `installationWith(fakeProfiles(...))`; CLI subprocess tests run `tests/fixtures/cli.ts` against the same production `main` function. Renderer checks explicitly construct Markdown/TOML/JSON, transport, resource and activation shapes. Actual CLI entrypoint/package behavior remains covered by packaging validation.

Native source-neutrality checks run as CLI validation from `scripts/profile-checks/` during the default `npm run check`; the typed runner reports the number executed and cleans temporary roots.

CLI module entrypoint detection treats a non-file host argument as an import, so a packed package can expose `main` to a programmatic host without executing dispatch or throwing during import. The offline package check exercises that path with a supplied synthetic profile.

`source-neutrality.ts` is a pure scanner over caller-supplied patterns and justified exceptions. Actual native constraints belong to CLI profile checks; unit tests use invented patterns. Profile-name guards enumerate filenames only and do not open real profiles. Packed tests verify every compiled source module has a source file, preventing stale modules from shipping.

Canonical tool identities are stable references; providers own argument/result schemas ([ADR-0020](adr/0020-canonical-identity-native-payloads.md)).
