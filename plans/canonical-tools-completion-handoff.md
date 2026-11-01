# Canonical tool identity — continuation handoff

Status: In progress

## Current direction

User approved a forward simplification, with no revert. Follow [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md) and ADR-0020. Shared canonical payload normalization is removed in the prepared working tree; provider schemas and consumer adapters own payload semantics. Do not resume universal captures or the old shape-extension plan.

## Workspace and commits

- Worktree: `/Users/justinfischman/.codex/worktrees/canonical-tools-completion/ai-dev-tooling`.
- Branch: `codex/canonical-tools-completion`; no reset, revert, merge or push.
- `83c7e94`: replacement plan and history assessment.
- `886ca0c`: accepted ADR-0020 and revised requirements.
- Coordinated runtime/contracts/tests/docs implementation is prepared but not committed pending the required synthetic golden review. Inspect `git status --short`; do not discard the work.

## Implemented in the working tree

- Envelope schemaVersion 3: canonical tool identity with untouched native JSON input/result/error; unknown identities retain payloads and null differs from absence. No duplicate tool.native wrapper.
- Complete native updatedOutput passes through existing output templates without translation/rebuilding. Event/outcome/effect/selector and permission allow checks remain.
- Runner config schemaVersion 2; old configs require reinstall. Identity table has names and MCP template only.
- Removed ToolTranslator, array/omission helpers, canonical field/schema exports, profile io mapping, MCP operation descriptors and shape-only projection plumbing.
- Retained canonical references/helpers, client-defined identities/contexts/collision checks, generic MCP names, dependency closure, external profile validation, synthetic tests and native CLI checks.
- Updated guard, documentation, generated artifacts and tests, including installed/copied runtime transport and obsolete-config diagnostics.
- Four normalization-specific native replay checks removed; archived live evidence retained unchanged. No clients, providers or MCP services invoked during simplification.

## Pending required review

An async user question requests approval for `tests/golden/synthetic.json`. The exact diff changes audit/guard runner configs from version 1 to 2 and removes tools.io; it also removes their two tool-io.js entries. All other golden output is unchanged. The original plan requires user review of every intended golden change. Do not commit/accept the golden before approval. Complete the implementation commit after approval; rerun checks only if the approved result changes.

## Consumer status

Private plan updated at `/Users/justinfischman/Documents/projects/agent-tool-caching/.plans/canonical-tool-shapes-migration-plan.md`; it remains outside public commits. Consumer code untouched. It now migrates canonical selectors/dispatch/policy keys but retains/refactors native extraction/rebuilding into boundary adapters. Unsupported shapes keep safe fallback/oversize handling. Before its implementation baseline, resolve direct raw-input compatibility and actual minimum installer release; do not claim existing 0.3.0 supports envelope 3.

## Next actions

1. Obtain the pending concrete golden review.
2. Commit the coordinated breaking change with affected docs and validation evidence; keep the reviewed golden and one synthetic profile.
3. Mark installer simplification complete and record the commit. Separate consumer implementation remains subsequent work with its own compatibility decisions and worktree.

Historical phase/capture details remain in the superseded plans and Git history. The prior clean baseline at 43d4f77 had 290 tests and 73 native checks; the removed tests exercised features intentionally deleted by ADR-0020.

Final prepared-implementation checks: `npm run build`, `npm run check` (140 definitions, 3 profiles, 69 native regressions), `npm test` (272 passed; 0 failures/skips/cancellations), and `git diff --check` passed. Generated identities/docs are current. The test run used the prepared golden; its required user acceptance is still pending. No product commit has accepted that diff.
