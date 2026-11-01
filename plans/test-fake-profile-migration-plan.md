# Migrate tests off real harness profiles

Status: Complete

Origin: the testing rule in `AGENTS.md` ("Tests cover generic code and contracts with the fake profile `tests/fixtures/profiles/synthetic.yaml` or inline data, never a real harness profile"). The user approved migrating the existing tests after `canonical-tool-references-plan.md` finishes. Validating a real profile stays a CLI check (`tools --harness <name> --check`, `npm run check`, `check-package`), not a test.

## Scope (measured 2026-11-01: test files that name a real harness or load `src/harnesses/*.yaml`)

32 of the test files mention `claude-code`, `codex`, `opencode`, `loadHarness` or `harnessNames`. Largest: `multi-harness` (111 references), `installation` (57), `hook-structural` (22), `config-file` (21), `hook-tool-after` (20), `scopes` (20), `render` (19), `cli`, `contracts`, `hook-allow`, `hook-lifecycle` (14-18 each). The golden tests (`golden.test.ts`, `tests/golden/*.json`) render every real profile by design.

## Approach

1. **Fake profiles as a fixture helper.** Add `tests/fixtures/profiles/` variants built from `synthetic.yaml` by overriding fields (a `fakeHarness(overrides)` helper in `tests/helpers.ts`), so a test controls exactly the paths, transforms, hooks modes and tools it needs. Several named fakes (for example `alpha`, `beta`, `gamma`) replace the three real names in multi-harness tests. Real names must not appear in tests.
2. **Order by dependence.** Start with tests that only need a name or path (`scopes`, `cli`, `contracts`, `source`, `usage`, `package`), then the hook tests (`hook-*`), then install/render (`installation`, `render`, `multi-harness`, `config-file`).
3. **Contract coverage replaces profile coverage.** Where a test asserted a real profile's output, assert the generic behavior it exercised (for example "a profile with `hooks.mode: file` writes the file at `hooks.file.path`") against a fake that sets that field.
4. **Goldens.** Replace the three per-client goldens with one golden for the synthetic profile, plus one golden per profile *shape* only if a shape (config/file/none hooks mode) is not covered by the synthetic one. Real-profile output is validated by `npm run check` and a CLI render check, not a golden. Per `AGENTS.md`, any `tests/golden` change needs the user's review before commit.
5. **Retire the guard tests that read real profiles:** the "every shipped profile maps only canonical ids" case in `tool-catalog.test.ts` is already covered by `check-package`; remove it.

## Phases

- [x] 1. Add `fakeHarness(overrides)` and the named fakes; document them in `tests/README.md` (create if absent).
- [x] 2. Migrate the name/path tests (`scopes`, `cli`, `contracts`, `source`, `usage`, `package`, `skill-directory`, `definition-preservation`, `generic-core-neutrality`, `tool-catalog`).
- [x] 3. Migrate the hook tests (`hook-*`). Gate: `npm test` green.
- [x] 4. Migrate install and render tests (`installation`, `render`, `config-file`, `multi-harness`). Gate: `npm test` green.
- [x] 5. Replace the goldens (user approved the three-to-one synthetic replacement on 2026-11-01).
- [x] 6. Add a guard: a test that fails if any test file under `tests/` mentions a name returned by `harnessNames()` or reads `src/harnesses/`. Gate: build, check, test.
- [x] 7. Update `AGENTS.md`/`docs/` only if the helper or golden description changes; report stale docs.

## Decisions (user, 2026-11-01)

- Goldens: replace the per-client goldens with one golden for the fake profile.
- Real profiles are validated by a CLI/script check that takes a profile name **or a file path**, so a profile written outside ai-dev-tooling gets the same check. That support is Phase 1 of `tool-definitions-extension-plan.md`; do it first, then add the end-to-end install check for real profiles as a `scripts/` check run by `npm run check` (not a test).

## Completion — 2026-11-01

- `fakeHarness`, `fakeProfiles`, `installationWith` and `fixtures/profile-variants.ts` provide controlled named data for contracts, CLI/subprocess, codecs, hooks, installation, shared-root state and scopes. The packed-package lifecycle also uses a supplied invented profile.
- The user approved replacing the three real-profile goldens with `tests/golden/synthetic.json`; config/file/none modes retain synthetic behavior coverage.
- Recorded native-profile regressions retain their assertions under `scripts/profile-checks/` and run from the default package checker. Generic emitter, runner, guard and compatibility cases stay in the unit suites. No native fixture was relabeled as synthetic.
- `check-package` accepts named and external-file profiles, validates tool coverage and performs temporary install/idempotence/remove checks. The default package check additionally runs the known-profile native/source regression suite.
- The new boundary guard scans all unit/fixture TypeScript for shipped names, direct package-profile loading/paths and recorded payload-fixture access. Filename-only discovery is retained by boundary/architecture guards so they can enforce prohibited names without reading actual profiles.
- `tests/README.md`, affected directory READMEs, architecture and changelog are current. ADR-0019 supersedes only ADR-0011's per-real-profile golden decision; the accepted ADR remains unchanged.
- Verification: build/check and all 287 unit tests pass; the package check also passes 69 native-profile/source regressions. No unit test is skipped. The count changed because native correctness checks moved into the mandatory CLI gate and duplicate per-client cases became controlled shape variants.

The catalog-extension live captures and `agent-tool-caching` migration remain separate work in [tool-definitions-extension-plan.md](tool-definitions-extension-plan.md); their quota blockers do not reopen this completed test migration.
