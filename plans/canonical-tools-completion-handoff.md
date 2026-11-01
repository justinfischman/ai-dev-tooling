# Canonical tools completion — continuation handoff

Status: In progress

Checkpoint: design change approved by the user after `43d4f77`. Stop universal payload capture/mapping work. Follow [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md): retain canonical identities and installer/profile improvements; remove shared payload normalization in a forward change from this tip. Runtime is still schemaVersion 2; no simplification code has landed. Last passing baseline: build/check, 290 tests and 73 native regressions. The historical resume sequence below is superseded. No revert/reset/new branch or consumer edit has been executed.

## Goal

Finish canonical tool references/shapes and owner-defined descriptors, then migrate the separate `agent-tool-caching` consumer. Keep runtime harness-agnostic, use synthetic unit tests, keep documentation current and make small validated commits in the separate worktree.

## Current state

- Branch: `codex/canonical-tools-completion`.
- Worktree: `/Users/justinfischman/.codex/worktrees/canonical-tools-completion/ai-dev-tooling`.
- Original checkout: `/Users/justinfischman/Documents/projects/ai-dev-tooling`, branch `main`, still at phase-three commit `87d38b9`.
- Latest continuation implements live-verified OpenCode Read/Grep mappings and generic `resultOmit` cleanup, with sanitized matched/no-match/rewrite captures and CLI regressions. Use `git log -1` for the latest checkpoint hash.
- No implementation edits remain uncommitted. Both checkouts were clean before preparing this documentation checkpoint; verify `git status --short` on resume.
- No merge or push was performed. Keep this worktree and branch for continuation.
- Worktree `node_modules/` is ignored and reuses the original checkout's installed packages via symlinks. No dependency versions changed.

## Completed

- Phase-three registry/runner implementation was reviewed and committed as `87d38b9` on the original branch.
- Added a synthetic install-to-copied-runner integration covering closure-only MCP descriptors, canonical translation/rewrite and incompatible rewrite rejection.
- Added `tools.mcp.io.inputRoot` for operation arguments without repeating field names per server. Explicit field mappings override root lookup.
- Completed OpenCode 2.2.5 Read/Grep matched/no-match translation and model-visible rewrites using `myprovider/auto`. Grep rewrites discard stale structured matches/counts through generic `resultOmit`; captures are sanitized and CLI regressions replay them.
- Added string-array paths (`blocks[*].value`, or `blocks.*.value`): join string leaves with a newline and normalize a rewrite into the first matching block while retaining other content.
- Required MCP fields cannot silently disappear; catalog/client-defined io sides also reject omitted required fields. Rewrite planning requires complete required result mappings.
- Added initial owned MCP descriptors for Bash process operations, filesystem text reads and GitHub searches. Published-source provenance and deliberately omitted unsupported types are recorded in `plans/results/tool-schema-sources.md`.
- `check-package` accepts `--profile <file>` or `--harness <name>`, with `npm run check:profiles` as the convenience command. It validates coverage and temporary install/idempotence/remove behavior without running services or connecting settings.
- Added typed `ProfileProvider` injection through CLI and all nested installation/status/shared-rule lookups; package profiles remain the default.
- Completed `plans/test-fake-profile-migration-plan.md`. Unit tests use invented data/layouts; the boundary guard rejects shipped names, direct profile loading/paths and recorded payload fixtures.
- The user approved the three-to-one golden replacement on 2026-11-01. `tests/golden/synthetic.json` is committed. Intended later golden changes still require review.
- Preserved native-profile regressions as mandatory default package CLI checks under `scripts/profile-checks/`; generic emitter/runner/codec/guard tests remain synthetic.
- Fixed CLI import entrypoint detection exposed by the offline packed-package fixture.
- ADR-0018 records owner-defined tool shapes; ADR-0019 records synthetic tests/native CLI validation. Earlier accepted ADRs were not rewritten.
- Extension phases 1–4 and 6 are implemented; phases 5 and 7 remain open. The original canonical-reference plan's consumer step 26 remains open.

## Validation

Final implementation validation at `bc1f91a`:

- `npm run build`: passed.
- `npm run check`: passed; 140 bundled definitions, 3 profiles, isolated lifecycle checks, 69 native-profile/source regressions, both generated tool artifacts current.
- `npm test`: 288 passed, 0 failed, 0 skipped/cancelled.
- `git diff --check`: passed.
- An external synthetic profile file was also smoke-checked through the package checker.
- Expected failure-path diagnostics appear during native regression validation; they are asserted scenarios, not failed checks.

Latest Grep checkpoint: build/check/test passed on 2026-11-01; 290 unit tests and 72 native-profile/source checks passed. OpenCode Read/Grep mappings are enabled; no synthetic golden changed.

## Historical resume sequence — superseded

1. Read `plans/tool-definitions-extension-plan.md`, `plans/results/canonical-capture-status.md` and `plans/results/tool-schema-sources.md`.
2. Recheck client quota/availability. The user identified Claude Code and OpenCode as the available authenticated clients. Do not infer payloads from documentation or error responses.
3. Use `myprovider/auto` and the explicit config-directory/config-file setup in the capture-status record. OpenCode Read/Grep matched/no-match/rewrite evidence is complete; next capture delegation and remaining clients' Read/Grep/delegation payloads. Record versions, native names, before/after payloads and expected fixture output. Keep sanitized evidence in `plans/results/`, never in unit tests.
4. Capture MCP argument objects, multiple text blocks, non-text content and any redundant structured/model-visible result copies. Only then add the real profiles' generic MCP mappings. No shipped profile enables `tools.mcp.io` yet.
5. Map the existing Read/Grep fields for remaining clients from their captures; add justified new catalog fields in `src/contracts/tools.yaml`, map them in `src/harnesses/*.yaml`, update explicit opaque sides, regenerate `npm run generate:tools` and `npm run generate:tool-names`, and run build/check/test. Review any intended synthetic golden diff before committing it.
6. Once phase 5 is actually complete, update the separate consumer plan at `/Users/justinfischman/Documents/projects/agent-tool-caching/.plans/canonical-tool-shapes-migration-plan.md` and proceed with its baseline/selectors/extractor/payload/tests/docs work in a separate checkout/worktree. That `.plans` directory is intentionally not committed to the public consumer repository.
7. The consumer plan still asks for decisions on dropping the raw native payload form and the minimum supported ai-dev-tooling version. Resolve those before crossing its baseline gate; do not silently assume they were answered.
8. Keep small commits and update progress/docs with each behavior change. Mark the original consumer step and extension phase 7 complete only after the consumer migration is implemented and validated.

## Blockers and unsuccessful attempts

- Claude Code: an isolated Read/Grep attempt returned `You've hit your session limit`, reset reported as 17:10 America/Chicago on 2026-11-01. Zero payloads captured.
- OpenCode 2.1.0: isolated standalone read/grep capture returned `provider.quota` / HTTP 429, free usage limit. Zero payloads captured. Verify quota or an available authenticated provider before retrying.
- Isolated OpenCode needed an allowed private local listen; an earlier managed-service attempt hit an occupied port. Do not change the user's service port/configuration to repeat the experiment.
- No MCP service was launched, no credentials were exported/imported and no personal settings were changed.
- Temporary capture helpers/logs were operational scratch files, not authoritative inputs. Continuation must not depend on their continued existence.

## Key files

- Registry/mapping: `src/lib/tool-registry.ts`, `src/lib/tool-catalog.ts`, `src/runtime/tool-io.ts`, `src/runtime/runner-config.ts`.
- Profile loading/lifecycle: `src/lib/harness.ts`, `src/lib/installation.ts`, `src/cli.ts`.
- Validation: `scripts/check-package.ts`, `scripts/profile-install-check.ts`, `scripts/profile-check-runner.ts`, `scripts/profile-checks/`.
- Test support: `tests/helpers.ts`, `tests/fixtures/profile-variants.ts`, `tests/fixtures/cli.ts`, `tests/fake-profile-boundary.test.ts`, `tests/golden/synthetic.json`.
- Current policy: `AGENTS.md`, `docs/adr/0018-tool-shapes-belong-to-their-owners.md`, `docs/adr/0019-synthetic-unit-tests-and-profile-validation.md`.

## Commit checkpoints since phase three

`6085a16` integration → `5f8a631` argument/text mappings → `e45e89a` profile checks → `1738b37` MCP descriptors → `125c2b4` approved golden → `e0a75ed` ADR-0018 → `30e37d7` contract tests → `b10309b` profile provider → `7c3e979` lifecycle tests → `5eca42b` native CLI regressions → `b584eac` CLI import fix → `c5dda76` completed test migration/ADR-0019 → `bc1f91a` required-field validation.

## Warnings

- OpenCode Read capture/rewrite/mapping is complete for the observed text-file shape. OpenCode Grep matched/no-match translation and rewrite are complete; delegation, other clients and real MCP mappings remain open; the consumer must not drop native parsing prematurely.
- Joined rewrites remove subsequent matching string blocks; their block-local metadata is not retained. Real profiles must also account for redundant structured/model-visible copies before enabling rewrite-output.
- Upstream descriptor evidence uses dated inspections of `main`, not immutable commit pins; no full server schema or unsupported types were guessed.
- Filename-only discovery in architecture/boundary guards is deliberate; those guards never open a real profile as a unit fixture. Static boundary checks do not replace source review of indirect access.

Latest delegation checkpoint: OpenCode successful capture, model-visible rewrite, canonical fields, profile mapping and native CLI regression implemented. Next payload work: MCP argument/multi-text/non-text coverage and remaining clients.

Delegation checkpoint validation: `npm run build`, `npm run check` (73 recorded native regressions), `npm test` (290 passed), and `git diff --check` passed. Generated artifacts are current; no golden changed. MCP captures and remaining client mappings are next.

Identity/native-payload planning checkpoint: replacement plan and commit-history assessment written; old unfinished gates marked historical. Build/check/test passed (290 tests, 73 native checks), no golden diff. Next action is replacement plan step 1, then coordinated runtime/config/schema removal; do not resume payload capture.
