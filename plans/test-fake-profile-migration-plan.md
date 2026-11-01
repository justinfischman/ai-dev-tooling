# Migrate tests off real harness profiles

Status: In progress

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
- [ ] 2. Migrate the name/path tests (`scopes`, `cli`, `contracts`, `source`, `usage`, `package`, `skill-directory`, `definition-preservation`, `generic-core-neutrality`, `tool-catalog`).
- [ ] 3. Migrate the hook tests (`hook-*`). Gate: `npm test` green.
- [ ] 4. Migrate install and render tests (`installation`, `render`, `config-file`, `multi-harness`). Gate: `npm test` green.
- [x] 5. Replace the goldens (user approved the three-to-one synthetic replacement on 2026-11-01).
- [ ] 6. Add a guard: a test that fails if any test file under `tests/` mentions a name returned by `harnessNames()` or reads `src/harnesses/`. Gate: build, check, test.
- [ ] 7. Update `AGENTS.md`/`docs/` only if the helper or golden description changes; report stale docs.

## Decisions (user, 2026-11-01)

- Goldens: replace the per-client goldens with one golden for the fake profile.
- Real profiles are validated by a CLI/script check that takes a profile name **or a file path**, so a profile written outside ai-dev-tooling gets the same check. That support is Phase 1 of `tool-definitions-extension-plan.md`; do it first, then add the end-to-end install check for real profiles as a `scripts/` check run by `npm run check` (not a test).

## Progress — 2026-11-01

The shared `fakeHarness(overrides)` helper and `tests/README.md` are implemented. `check-package` accepts `--profile <file>` and `--harness <name>`, and `npm run check` includes isolated install/idempotence/remove checks for real profiles. Generic checker behavior is tested with the fake profile. Phase 2 has started: `tool-catalog.test.ts` no longer loads real profiles and `source.test.ts` uses an invented override filename. Phase 5 is complete: the user approved replacing the three real-profile goldens with one synthetic golden. Phases 2–4 and 6–7 remain open. Build/check and all 353 tests pass (the three profile golden cases became one, and the redundant shipped-profile catalog case moved to package validation).

Additional migrated suites: `contracts`, `definition-preservation` and `hook-profile` now use invented profiles for format/field preservation, activation policy and selector mapping. Annotation ownership is tested through a pure checker supplied with synthetic profile names. Installer/CLI and remaining legacy hook suites still need migration.

Installer and CLI profile loading now accept a typed `ProfileProvider`, including nested connect/status/update and cross-profile block lookups. `fakeProfiles` drives a full synthetic CLI/installation lifecycle test; `usage.test.ts` now uses an invented transcript codec. This unblocks migration of the remaining installer and CLI suites.

Further migrated suites: `cli`, `render`, `skill-directory`, `hook-install` and `hook-projection` now load only invented profiles. Renderer assertions explicitly cover resource counts/locations and format bodies; hook lifecycle assertions retain personal-group preservation, update, drift, conflicts and removal. Remaining legacy suites include `installation`, `multi-harness`, `scopes`, `config-file`, packaging, emitter/effect and event-specific hook checks, plus the neutrality guards. Phase-wide boxes remain open until all listed files are migrated.

Recorded native-profile event/effect/allow/plugin regressions have moved, with their assertions preserved, into `scripts/profile-checks/` and the default package CLI check. Generic emitter and bundled-guard unit cases stay in `tests/`. This follows the requirement that real-profile validation belongs in scripts; no fixture was relabeled as synthetic. Remaining unit suites with real-profile dependencies are tracked separately.
