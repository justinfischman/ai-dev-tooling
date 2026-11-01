# src/lib

Runtime modules between the CLI and the data in `definitions/`, `contracts/`, `models/` and `harnesses/`.
The overall picture is in [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md); lifecycle behavior in [../README.md](../README.md).

| Module | Responsibility |
|---|---|
| `source.ts` | `loadSource` (validate and load a collection), `withSource` (local root or disposable Git checkout), link and resource reference validation. Package entry point (`exports` in `package.json`); also re-exports the model classes. |
| `contracts.ts` | Load kind contracts, validate data against them (`validateContractData`), `parseDefinition`, `validateLayout`, `definitionDependencies` (async; resolves `{path:}` folders from contracts), `packageDefinition` (async), `loadHarnessSchema`. Delegates hook cross-field checks to `src/hooks`. |
| `selection.ts` | Expand selectors (`kind:name`, quoted wildcards, `--all`) and compute the transitive dependency closure. |
| `tool-catalog.ts` | The canonical tool catalog (`../contracts/tools.yaml`), validation of a profile's `tools` block, and `ToolCatalog`, which resolves a tool selector to its canonical id and `native.<context>` names, and builds the closed `$tools` object for templates (catalog ids and the tools the profile defines). |
| `tool-registry.ts` | `ToolRegistry`: merges the catalog, profile-defined tools (equal duplicates accepted, conflicts rejected with the promote-to-catalog message) and the MCP descriptors of an install closure (`withMcp`). |
| `capabilities.ts` | Parse agent tool references (`$tools.<id>`, `$tools.mcp.<server>.<operation>`) and validate capability groups. |
| `harness-names.ts` | `profileDirectory` and `harnessNames()`: the single source of truth for which harnesses exist (the `*.yaml` files in `src/harnesses/`). Also used to derive reserved `annotations.metadata` key prefixes in `contracts.ts`. |
| `harness.ts` | Load harness profiles (package-owned only; re-exports `harnessNames`), validate them (`parseHarnessDefinition`), derive advisory fields from contracts. |
| `harness-hooks.ts` | `parseHookProfile`: builds the typed `hooks` block of a profile, enforces what each `mode` requires or forbids and validates events and effects against the `EventCatalog`. |
| `config-merge.ts` | `ConfigMergeStrategy` (`conflicts`, `apply`, `drift`, `editJson`) with `EntryMerge` (whole top-level entries, e.g. MCP servers) and `GroupMerge` (individual groups inside shared arrays, identity by canonical value, element-level JSON edits), `MergeStrategyRegistry` (`ConfigOutput.merge`, default `entries`) and `stable`. |
| `render.ts` | Pure `render(selection, harness, destination)` producing a `Projection` of files, configuration entries and notes. Consults a `ProjectorRegistry` (default `createProjectorRegistry()`) once per item before its per-kind branches and implements `OutputSink`/`ProjectionContext` for it; `hook` items are projected by `HookProjector`, which emits the runner, `hook.json` and the client registration (or fails with the unmet requirement); config outputs with `merge: 'groups'` from several hooks are combined per native file and section. |
| `actions.ts` | `{name:arg}` runtime actions in canonical strings: normalize legacy spellings, render per profile. |
| `references.ts` | Rewrite Markdown link destinations, leaving fenced code alone. |
| `instruction-block.ts` | Composed managed instruction block: marker pair, `<!--adt-->` rule sections sorted by name, section parsing, `composeBlock` (primary contributor, digests, conflicts, rebased digests). |
| `installation.ts` | Per-harness installation state (schema 4, `state/<harness>.yaml`; legacy schema 3 migrated), ownership, plans for install, remove, connect and update, status and update checks, applying a plan. |
| `storage.ts` | Safe paths, exclusive lock, atomic replacement, rollback journal, recovery. |
| `authoring.ts` | `createEntity`: scaffold a validated package for `create`. |
| `usage.ts` | Read-only session transcript reader driven by a profile's `usage` block. |
| `validation.ts` | Small shared validators: `slug`, `entityId`, `relativePath`, `dataMap`, `yamlMap`, `nonempty`, `digest`. |

## Rules for this directory

- No harness-specific logic ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)); read profile data instead.
- `render` has no I/O; all file access goes through `storage.ts` and `source.ts`.
- Values from collections are untrusted: validate paths with `relativePath` / `safePath`, and never evaluate source strings as templates.
- Strict TypeScript, no untyped escapes ([ADR-0009](../../docs/adr/0009-typescript-only-strict.md)).
- A behavior change here updates [../README.md](../README.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and the changelog in the same change.


Generic MCP argument mapping supports `tools.mcp.io.inputRoot: ["$"]` (or paths to wrapped argument objects). The runner reads only each operation's declared fields, with explicit `input` field mappings taking precedence. A required unmapped or absent field makes the side opaque; rewrite planning requires all required result fields to be mapped.

Tool io paths may select one array with `blocks[*].value` (equivalently `blocks.*.value`): string leaves join with a newline. Rewriting replaces the first matching block's string and removes subsequent matching string blocks, preserving nonmatching content, the first block's other fields and outer metadata. A joined rewrite requires an original matching block; it cannot synthesize an unknown native block format. Redundant mapped paths are kept consistent.

Tool ownership and the registry contract follow [ADR-0018](../../docs/adr/0018-tool-shapes-belong-to-their-owners.md). Shared catalog code generation remains separate from profile-owned and closure-owned descriptors.

`contracts.ts` exposes the pure `assertCanonicalAnnotations` check; `parseDefinition` supplies the package profile names, while tests supply invented names to verify metadata ownership.

`harness.ts` exports `ProfileProvider` and `packageProfiles`. Installation functions accept the provider as an optional final argument and carry it through nested profile lookups. `main(argv, provider)` uses it for CLI profile discovery and installation operations.

`source-neutrality.ts` checks supplied source text against supplied patterns and validates exceptions, without knowing any client names. Native constraints are passed by package validation; tests use invented patterns.

A declared io side for a catalog or profile-defined tool must map every required canonical field; optional fields may be omitted, and an unsupported side stays explicitly unmapped/opaque. Generic MCP mappings are checked against each operation at translation/rewrite planning time.
