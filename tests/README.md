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
| `harness-agnostic.test.ts` | `src/**/*.ts` never names a harness profile (names come from `src/harnesses/`; empty allowlist). |
| `hook-profile.test.ts` | The profile `hooks` block: schema and mode rules with named errors, synthetic config/file profiles, `HookProfile`, `EventBinding`, `SelectorMapper`, `Matcher`, scope path remapping and advisory fields, using the invented-client fixture `fixtures/profiles/synthetic.yaml` (config mode; file mode derived in the test). |
| `merge-contract.test.ts` | Contract over `EntryMerge` and `GroupMerge` (idempotent apply, removal restores the rest, unrelated entries untouched) and group conflict rules. |
| `hook-install.test.ts` | Hook lifecycle on synthetic config profiles: connect into a target with the user's own hooks, idempotent reconnect, update, modified-owned-group conflict, removal; creating and removing the file; unmanaged identical group. |
| `hook-bundled.test.ts` | Guard detector, canonical handler protocol and symlink invocation; real-profile rendering is checked by the package script. |
| `hook-emitters.test.ts` | Generic emitter contract, synthetic config/file emission, runner installation and parser acceptance. Native runner/plugin regressions are in the CLI profile checks. |
| `hook-projection.test.ts` | The hook projection seam: compatibility policies (supported, unsupported event/effect/selector/mode, skip), `RegistrationBuilder` with invented profiles with different native ids/separators, `HookProjector` with a fake `OutputSink` and emitters, `ProjectorRegistry`, and `render` routing hooks through an injected registry. |
| `hook-runner.test.ts` | The runner in `src/runtime`: envelope mapping and truncation, handler exit/JSON handling, output mapping, `onError` policies, `hook.json` validation, `SpawnProcessHost` bounds, and an end-to-end run of the compiled runner with a real handler script. |
| `error-policy-contract.test.ts` | Contract assertions over every `ErrorPolicy` (`FailOpen`, `FailClosed`, a test double). |
| `architecture.test.ts` | `src/hooks` imports only `definitions`, shared type files and itself, has no import cycles, the projection seam never imports `render.ts`, and `src/runtime` imports only itself and `node:` builtins. |
| `hook-rules.test.ts` | The `hook` kind: event catalog, one test per validation rule and every illegal effect/event/selector combination, contract shapes, scaffold, `{path:}` closure, kind lists derived from `KINDS`, render rejection. Flat file because `npm test` globs `dist/tests/*.test.js`. |
| `contracts.test.ts` | Kind contracts: named entrypoints, kind-specific fields, resource layout policy, rule activation and MCP transport shapes, optional agent capabilities. |
| `definition-preservation.test.ts` | Canonical definitions are preserved identically across invented format/layout variants; one harness schema; capability, input-schema and icon validation. |
| `source.test.ts` | Transitive closure and cycles, missing dependencies, rejected collection overrides and legacy entrypoints, `create` scaffolding, Git sources, resource link validation. |
| `skill-directory.test.ts` | Directory skill packages and resource destinations. |
| `config-file.test.ts` | `ConfigFile` references, directives and boolean expressions. |
| `render.test.ts` | Native path collisions, MCP transports, link and resource translation, on-demand skills and `preloadSkills`. |
| `golden.test.ts` | Byte-for-byte output of one invented profile for a fixture collection with all definition kinds, canonical fields and transport variants. |
| `installation.test.ts` | Plan, install, update, drift, conflicts, remove, locks, rollback and recovery, configuration merging. |
| `scopes.test.ts` | Invented project/global roots, relocation, companion mapping, CLI targets and scoped helper paths. |
| `multi-harness.test.ts` | Shared-root state, deterministic rule contributors, races and section ownership with invented profiles and collections. |
| `usage.test.ts` | The `usage` transcript report. |
| `cli.test.ts` | Command dispatch and argument errors. |
| `package.test.ts` | The packed tarball contents and an offline install run outside the checkout. |

## Golden files

`tests/golden/synthetic.json` holds the expected rendered bytes for the invented profile. When an output change is intended,
regenerate and review the diff in version control:

```sh
UPDATE_GOLDEN=1 npm test
git diff tests/golden
```

An unintended diff is a bug in the change. Adding a real profile does not add a golden: use `npm run check:profiles` for its isolated install validation. File/none hook modes remain covered by synthetic behavioral tests.

Recorded native payload regressions are registered under `scripts/profile-checks/` and run by the default package check. Their preserved assertions are no longer unit tests; see `scripts/profile-checks/README.md` for scope and limits. `profile-check-runner.test.ts` checks cleanup and failure reporting with synthetic cases.

Native payload transport tests cover unknown identities, all JSON value forms, null versus absence, errors, bounds and complete replacements. The installed/copied runner integration verifies schemaVersion 3 envelopes and native MCP rewrites without operation schemas. Normalization-only tests were removed with ADR-0020.
