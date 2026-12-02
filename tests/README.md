# tests

Node's built-in test runner over the compiled output. `npm test` runs `npm run build` and then
`node --test dist/tests/*.test.js`. Strategy: [ADR-0019](../docs/adr/0019-synthetic-unit-tests-and-profile-validation.md), superseding the per-profile golden part of [ADR-0011](../docs/adr/0011-golden-output-and-isolated-tests.md).

## Rules

- Use temporary roots only. `fixture(t)` in `helpers.ts` creates a directory under the OS temp folder with `collection`, `artifacts` and `project` subfolders and removes it after the test. Never use `~/.agents` or a harness's real directories.
- Do not load the live `bundled/` collection or assert its counts; build a fixture with `writeEntity` / `completeCollection`. Validation of `bundled/` is done by `npm run check`.
- Do not start MCP services or publish.

## Invented profiles

`fakeHarness(overrides)` in `helpers.ts` starts from `fixtures/profiles/synthetic.yaml`, completes its tool coverage and deeply merges overrides. Arrays replace defaults; use names such as `alpha` and `beta` for multi-profile behavior. Native-name overrides clear an inherited unmapped note; note overrides clear native names. Each call creates an independent `Harness` with a digest of its data. `fakeProfiles({alpha: overrides, beta: overrides})` supplies those names to CLI and installer operations through `ProfileProvider`. `installationWith(provider)` binds every lifecycle function to that provider, including nested lookups. `fixtures/cli.ts` invokes production CLI dispatch in a subprocess with invented profiles. `fixtures/profile-variants.ts` builds explicit JSON, TOML/shared-skill and nested-JSON/alternate-path layouts for installer tests. Tests cover generic behavior and contracts with these fixtures, never real profiles.

Real-profile validation belongs in `npm run check` and `npm run check:profiles -- --profile /path/to/profile.yaml` (or `--harness <name>`), which perform isolated install, idempotence and removal checks. The migration is complete; `fake-profile-boundary.test.ts` checks unit sources for shipped names, direct profile loading and recorded native-payload fixtures. Architecture/boundary guards enumerate filenames only, without opening real profiles.

## Suites

| File | Covers |
|---|---|
| `fake-profile-boundary.test.ts` | Unit-source boundary: no shipped profile names, direct package-loader/profile paths or recorded native payload fixtures. |
| `generic-core-neutrality.test.ts` | Pure source scanner with caller-supplied patterns and exception validation; actual native constraints run in CLI checks. |
| `profile-install-check.test.ts` | Synthetic fixture isolation/coverage and the isolated profile-install checker. |
| `harness-agnostic.test.ts` | `src/**/*.ts` never names a harness profile (names come from `src/harnesses/`; empty allowlist), and `render.ts`, `models/harness.ts` and `capabilities.ts` hold no kind literals (kinds come from `KINDS`; a `.kind` comparison is allowed only against `grantTarget`). |
| `merge-contract.test.ts` | Contract over `EntryMerge` (idempotent apply, removal restores the rest, unrelated entries untouched). |
| `hook-removal.test.ts` | Hooks are not a kind; obsolete profile `hooks` block and legacy `hooks/` folder are rejected with migration guidance. |
| `bundle-migration.test.ts` | Legacy plugin/hook forms rejected before any write (source, profile, installation state), nested and shared bundle closure, independent install, update/remove reachability, the `use-evidence-kit` guide, and user-owned native hooks coexisting through install, update and remove. |
| `contracts.test.ts` | Kind contracts: named entrypoints, kind-specific fields, resource layout policy, rule activation and MCP transport shapes, optional agent capabilities. |
| `skill-grants.test.ts` | `grants` on skills and rules: `*` and named targets, `except`, order and dedupe, MCP closure, validation, update detection when a grant changes. |
| `definition-preservation.test.ts` | Canonical definitions are preserved identically across invented format/layout variants; one harness schema; capabilities, input-schema and icon validation. |
| `source.test.ts` | Transitive closure and cycles, missing dependencies, rejected collection overrides and legacy entrypoints, `create` scaffolding, Git sources, resource link validation. |
| `skill-directory.test.ts` | Directory skill packages and resource destinations. |
| `config-file.test.ts` | `ConfigFile` references, directives and boolean expressions. |
| `legacy-profile-adapter.test.ts` | schemaVersion 1 entries map onto the generic profile model (`entryShape`, `LegacyProfileAdapter`). |
| `transform-parser.test.ts` | Parsing transform entries into the transform model, with errors for invalid shapes. |
| `path-template.test.ts` | Path templates: parsing, expansion and scope relocation. |
| `join-directive.test.ts` | The `join` directive in templates. |
| `path-registry.test.ts` | `PathRegistry` and `ResourceLayout`: logical path registration and collisions. |
| `sinks.test.ts` | `FileSink`, `AggregateSink`, `MergeSink` and `ProjectionSinks` write behaviour. |
| `render-notes.test.ts` | Notes the renderer adds to the projection. |
| `capabilities.test.ts` | Capability and `grants` handling over any definition that carries them, and the contract-derived grant target (`pickGrantTarget`, `grantTargetKind`). |
| `extensions.test.ts` | `extends:`, `import:`, `$remove` merge, the extension registry and `--register-*` resolution. |
| `binding-providers.test.ts` | The profile, not the item kind, selects the binding provider; kinds without capabilities get no tools; note order. |
| `coverage.test.ts` | Coverage values derived from contracts (enums, `oneOf` discriminators, `coverage` opt-out and order). |
| `profile-check.test.ts` | `ProfileChecker` findings (unknown sinks, variables, bindings, missing kinds) and `schemaVersionNotes`. |
| `cli-profile-check.test.ts` | `tools --check` through the CLI: abstract-base gaps fail, `unsupported:` and fallbacks are `info`, the schemaVersion 1 deprecation line. |
| `harness-load.test.ts` | `loadHarness` / `loadHarnessFile` for schemaVersion 1, 2 and mixed files. |
| `profile-loader-extends.test.ts` | The loader resolves `extends` and attaches each kind's coverage. |
| `profile-v2-install.test.ts` | Install over a schemaVersion 2 profile: `previousSections` migration and scope `pathMappings`. |
| `profile-v2-sinks.test.ts` | Named sinks (merge, env action) and rejection of old-only keys in a v2 file. |
| `render-rule-pilot.test.ts` | Rule rendering: aggregate base, capsule variants (`!= 'always'`), capsule index lines with globs, contract embed. |
| `render.test.ts` | Native path collisions, MCP transports, link and resource translation, on-demand skills and `preloadSkills`. |
| `golden.test.ts` | Byte-for-byte output of one invented profile for a fixture collection with all definition kinds, canonical fields and transport variants. |
| `installation.test.ts` | Plan, install, update, drift, conflicts, remove, locks, rollback and recovery, configuration merging. |
| `scopes.test.ts` | Invented project/global roots, relocation, companion mapping, CLI targets and scoped helper paths. |
| `multi-harness.test.ts` | Shared-root state, deterministic rule contributors, races and section ownership with invented profiles and collections. |
| `usage.test.ts` | The `usage` transcript report. |
| `cli.test.ts` | Command dispatch and argument errors. |
| `package.test.ts` | The packed tarball contents and an offline install run outside the checkout. |
| `tool-catalog.test.ts` | Canonical tool ids resolve; removed aliases and `client:`/`mcp:` selectors name their replacement; a profile maps only canonical ids. |
| `tool-definitions.test.ts` | Client-defined tool identities (names, support contexts, reserved ids) and migration diagnostics for removed payload declarations and obsolete mapping configuration. |
| `tool-names-doc.test.ts` | The generated tool-names page lists native names, contexts, notes and availability per profile. |
| `tool-names.test.ts` | Catalog coverage (every tool mapped or noted), definitions use only catalog tools, and the literal guard for quoted native names and old selector strings. |
| `tool-registry.test.ts` | The registry aggregates client-owned tool identities without shared payload schemas. |
| `tools-catalog-codegen.test.ts` | The committed typed catalog equals what `tools.yaml` generates; each `Tools` entry is a reference the resolver accepts. |
| `usage-filters.test.ts` | Usage reporting from transcripts: `firstAt`, `lastAt`, project, and `--since`/project filters (absent data never excludes), with project taken from each record or a session header; relative `--since` values. |

## Golden files

`tests/golden/synthetic.json` holds the expected rendered bytes for the invented profile. When an output change is intended,
regenerate and review the diff in version control:

```sh
UPDATE_GOLDEN=1 npm test
git diff tests/golden
```

An unintended diff is a bug in the change. Adding a real profile does not add a golden: use `npm run check:profiles` for its isolated install validation.

`scripts/profile-checks/` holds the remaining native source-neutrality check run by `npm run check`; see its README. `profile-check-runner.test.ts` checks cleanup and failure reporting with synthetic cases.

Native payload transport tests cover unknown identities, all JSON value forms, null versus absence, errors, bounds and complete replacements. The installed/copied runner integration verifies schemaVersion 3 envelopes and native MCP rewrites without operation schemas. Normalization-only tests were removed with ADR-0020.
