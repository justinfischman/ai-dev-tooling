# src/lib

Runtime modules between the CLI and the data in `definitions/`, `contracts/`, `models/` and `harnesses/`.
The overall picture is in [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md); lifecycle behavior in [../README.md](../README.md).

| Module | Responsibility |
|---|---|
| `source.ts` | `loadSource` (validate and load a collection), `withSource` (local root or disposable Git checkout), link and resource reference validation. Package entry point (`exports` in `package.json`); also re-exports the model classes. |
| `contracts.ts` | Load kind contracts, validate data against them (`validateContractData`), `parseDefinition`, `validateLayout`, `definitionDependencies` (async; resolves `{path:}` folders from contracts), `packageDefinition` (async), `loadHarnessSchema`, `pickGrantTarget` / `grantTargetKind` (the one kind whose contract sets `grantTarget: true`). |
| `selection.ts` | Expand selectors (`kind:name`, quoted wildcards, `--all`) and compute the transitive dependency closure. |
| `tool-catalog.ts` | The canonical tool catalog (`../contracts/tools.yaml`), validation of a profile's `tools` block, and `ToolCatalog`, which resolves a tool selector to its canonical id and `native.<context>` names, and builds the closed `$tools` object for templates (catalog ids and the tools the profile defines). |
| `tool-registry.ts` | Aggregates catalog and profile-owned identity descriptions; payload schemas belong to providers. |
| `capabilities.ts` | Parse agent tool references (`$tools.<id>`, `$tools.mcp.<server>.<operation>`) and validate the flat capabilities list (unique selectors); validate `grants` on skills and rules and compute an agent's effective tools (own capabilities plus granted, including `@dependents` grants resolved by `directDependencyIds`, minus granters that `except` the agent, `effectiveTools(item, items, grantTarget)`; only items of the contract-marked `grantTarget` kind receive grants). |
| `harness-names.ts` | `profileDirectory` and `harnessNames()`: the single source of truth for which harnesses exist (the `*.yaml` files in `src/harnesses/`). Also used to derive reserved `annotations.metadata` key prefixes in `contracts.ts`. |
| `harness.ts` | Load package or external profile files into a `Harness` (the profile model plus its kind-independent sections); inject `ProfileProvider` through CLI and installer. |
| `profile-loader.ts` | `parseProfile` / `parseProfileModel` / `loadProfileModelFile` / `loadProfileFileTools`: any layout into a `LoadedProfile` (`ProfileModel` + `ProfileSections`). |
| `profile-sections.ts` | Kind-independent profile sections: scopes, usage, tools, advisory fields, removed-field rejection, path templates. |
| `legacy-profile-adapter.ts` | The only code that parses or lowers the schemaVersion 1 entry shape (`transforms`, `mcp:`, `bundle:`), including the per-version key checks and per-kind dispatch the loader calls. |
| `transform-parser.ts` | `EntryParser`: parses one `transforms` entry of a schemaVersion 2 profile (base, `variants`, `outputs`, `resources`, `bindings`, `index`) into the profile model; `fieldBindings`, `inferredEncoding`. |
| `profile-checker.ts` | `ProfileChecker` for `tools --profile <file> --check`: findings as `<file>: <field path>: <problem>; <fix>` (`problems()` fail, `notes()` are information), and `schemaVersionNotes` (the schemaVersion 1 deprecation line). |
| `extensions.ts` | `ExtensionRegistry`: profiles, presets and kinds registered by path (`--register-profile|--register-preset|--register-kind`), and `resolveExtensions` for `extends:` / `import:`. |
| `profile-merge.ts` | `LayerMerge`: the layer merge behind `extends` and `import`, with `{ $remove: true }`. |
| `tool-allowlist.ts` | `allowlistSizes` / `emptyAllowlistProblems`: rendered size of every field that reads a tool binding, and the empty-despite-declared-tools problems `npm run check` fails on. |
| `binding-providers.ts` | `BindingProviders`: named, stateless providers a profile binds into templates (`effectiveTools`); `effective` receives the contract-derived grant target. |
| `config-merge.ts` | `ConfigMergeStrategy` (`conflicts`, `apply`, `drift`, `editJson`) with `EntryMerge` (whole top-level entries, e.g. MCP servers), `MergeStrategyRegistry` (resolves the entry strategy) and `stable`. |
| `coverage-derivation.ts` | `CoverageDerivation.derive(kind, definition)`: the `CoverageField`s of a kind contract (enums, `oneOf` discriminators, `coverage` annotations validated against the schema values). |
| `render.ts` | Pure `render(selection, harness, destination)` producing a `Projection` of files, configuration entries and notes. |
| `path-registry.ts` | `ResourceLayout` and the resource path registry: where each item's resources install and how `$install` references resolve (`Unresolved installer resource` on a miss). |
| `sinks.ts` | `FileSink`, `AggregateSink`, `MergeSink` and `ProjectionSinks`: where rendered output lands, with collision and installer-metadata overlap checks. Outputs naming the same sink share one instance. `AggregateSink` also writes the optional index sections last, one per heading in heading order (an output's `index:` spec with its optional `format` template, `indexLine`). |
| `actions.ts` | `{name:arg}` runtime actions in canonical strings: normalize legacy spellings, render per profile. |
| `references.ts` | Rewrite Markdown link destinations, leaving fenced code alone. |
| `instruction-block.ts` | Composed managed instruction block: marker pair, `<!--adt-->` rule sections sorted by name, section parsing, `composeBlock` (primary contributor, digests, conflicts, rebased digests), `blockDriftReason` (why a recorded block differs on disk, including missing markers). |
| `installation.ts` | Per-harness installation state (schema 4, `state/<harness>.yaml`; legacy schema 3 migrated), ownership, plans for install, remove, connect and update, status and update checks, applying a plan. |
| `storage.ts` | Safe paths, exclusive lock, atomic replacement, rollback journal, recovery. |
| `authoring.ts` | `createEntity`: scaffold a validated package for `create`. |
| `usage.ts` | Read-only session transcript reader driven by a profile's `usage` block. |
| `usage-filter.ts` | `UsageFilter`: parses `--since`/`--project` and decides which sessions to keep. |
| `session-meta.ts` | `SessionMeta`: collects a transcript's first/last timestamp and project directory from the profile's `session` paths. |
| `record-path.ts` | Dotted-path reads, equality matching and numeric sums over parsed JSON records. |
| `validation.ts` | Small shared validators: `slug`, `entityId`, `relativePath`, `dataMap`, `yamlMap`, `nonempty`, `digest`. |

## Rules for this directory

- No harness-specific logic ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)); read profile data instead.
- `render` has no I/O; all file access goes through `storage.ts` and `source.ts`.
- Values from collections are untrusted: validate paths with `relativePath` / `safePath`, and never evaluate source strings as templates.
- Strict TypeScript, no untyped escapes ([ADR-0009](../../docs/adr/0009-typescript-only-strict.md)).
- A behavior change here updates [../README.md](../README.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and the changelog in the same change.



`contracts.ts` exposes the pure `assertCanonicalAnnotations` check; `parseDefinition` supplies the package profile names, while tests supply invented names to verify metadata ownership.

`harness.ts` exports `ProfileProvider` and `packageProfiles`. Installation functions accept the provider as an optional final argument and carry it through nested profile lookups. `main(argv, provider)` uses it for CLI profile discovery and installation operations.

`source-neutrality.ts` checks supplied source text against supplied patterns and validates exceptions, without knowing any client names. Native constraints are passed by package validation; tests use invented patterns.

Tool catalog/registry data carries identity and description only; provider schemas and payload translation are outside installer contracts (ADR-0020).
