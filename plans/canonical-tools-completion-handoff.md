# Canonical tool identity — continuation handoff

Status: Complete — installer simplification; consumer migration is next

## Current direction

User approved a forward simplification, with no revert. Follow [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md) and ADR-0020. Shared canonical payload normalization is removed by this change; provider schemas and consumer adapters own payload semantics. Do not resume universal captures or the old shape-extension plan.

## Workspace and commits

- Active checkout: `/Users/justinfischman/Documents/projects/ai-dev-tooling` on local `main`.
- The user authorized merging the completion branch and removing its managed worktree. Use this main checkout for continuation; the former completion worktree was removed with Git after the app declined removal of its active checkout.
- `codex/canonical-tools-completion` was fast-forwarded into local `main` at `0e55684`. No reset, revert, push or publication.
- `83c7e94`: replacement plan and history assessment.
- `886ca0c`: accepted ADR-0020 and revised requirements.
- Coordinated runtime/contracts/tests/docs implementation and the user-approved golden are included in the completion commit. Implementation commit: `0e55684`; `7355841` was the prior progress checkpoint.

## Implemented

- Envelope schemaVersion 3: canonical tool identity with untouched native JSON input/result/error; unknown identities retain payloads and null differs from absence. No duplicate tool.native wrapper.
- Complete native updatedOutput passes through existing output templates without translation/rebuilding. Event/outcome/effect/selector and permission allow checks remain.
- Runner config schemaVersion 2; old configs require reinstall. Identity table has names and MCP template only.
- Removed ToolTranslator, array/omission helpers, canonical field/schema exports, profile io mapping, MCP operation descriptors and shape-only projection plumbing.
- Retained canonical references/helpers, client-defined identities/contexts/collision checks, generic MCP names, dependency closure, external profile validation, synthetic tests and native CLI checks.
- Updated guard, documentation, generated artifacts and tests, including installed/copied runtime transport and obsolete-config diagnostics.
- Four normalization-specific native replay checks removed; archived live evidence retained unchanged. No clients, providers or MCP services invoked during simplification.

## Golden approval

The user approved and instructed committing `tests/golden/synthetic.json`. Verified against HEAD: only audit/guard runner config version 1 to 2, removal of tools.io, and removal of their two tool-io.js entries. All other golden output is unchanged.

## Consumer status

Private plan updated at `/Users/justinfischman/Documents/projects/agent-tool-caching/.plans/canonical-tool-shapes-migration-plan.md`; it remains outside public commits. Consumer code untouched. It now migrates canonical selectors/dispatch/policy keys but retains/refactors native extraction/rebuilding into boundary adapters. Unsupported shapes keep safe fallback/oversize handling. Before its implementation baseline, resolve direct raw-input compatibility and actual minimum installer release; do not claim existing 0.3.0 supports envelope 3.

## Next actions

Installer simplification is complete. Begin the consumer migration separately from its revised private plan: resolve raw-input compatibility and the actual minimum installer release, create/reuse its isolated worktree, record baseline, migrate canonical identity dispatch/selectors, and retain native boundary adapters. Do not resume universal payload captures. No release version was assigned or published here.

Historical phase/capture details remain in the superseded plans and Git history. The prior clean baseline at 43d4f77 had 290 tests and 73 native checks; the removed tests exercised features intentionally deleted by ADR-0020.

Final prepared-implementation checks: `npm run build`, `npm run check` (140 definitions, 3 profiles, 69 native regressions), `npm test` (272 passed; 0 failures/skips/cancellations), and `git diff --check` passed. Generated identities/docs are current. The test run used the prepared golden; the user approved it and its exact scope was verified. No runtime changes followed the passing checks.

Local integration checkpoint: main fast-forwarded to `0e55684`; build/check/test passed in the main checkout (272 tests, 69 native checks). The clean completion worktree was removed. No push, publish or release was performed. The completion branch remains as a local reference.

New scope clarification: the user wants hooks removed from this installer. Follow `plugin-to-bundle-plan.md` for the proposed six-kind boundary. The completed envelope-3 implementation is the current baseline, but not the future product boundary. The consumer must own native hook registration/transport as well as adapters; revise its implementation plan before proceeding. No hook deletion has shipped yet.
