# Canonical tool identity with native payloads

Status: Complete — installer simplification; consumer implementation remains separate

Decision: the user agreed to stop universal input/output normalization and requested this implementation plan and a rollback assessment. This plan supersedes the unfinished shape-extension/capture work; it does not claim the simplification is implemented.

## Target contract

Keep `$tools.<id>` and `$tools.mcp.<server>.<operation>`, canonical `tool.name`, native-name resolution, selectors, dependency closure, availability checks, external profile files, and generated identity helpers/documentation. Tool providers remain authoritative for schemas; the installer does not fetch, execute or mirror their schemas. Installation stays offline with respect to services.

A hook envelope uses **schemaVersion 3**: `tool.name` is canonical identity; `tool.nativeName`, `callId` and `wrapper` retain their current meanings. `tool.input`, `tool.result` and `tool.error` are optional native JSON values copied from the profile's event-level paths, with no field extraction, coercion, joining or schema filtering. Unknown tool names still carry payloads; absence differs from null. Remove the redundant `tool.native` wrapper. Keep the top-level `native` event copy and the existing bounded/truncated behavior (drop the full event first, then bulky payload fields, preserve identity). Do not reuse version 2 for changed semantics or downgrade to version 1.

A handler's `updatedOutput` is the **complete native tool result**, passed through to the existing event/effect output mapping. The consumer adapter constructs it. No automatic text merging, stale-field omission or canonical rebuilding occurs. Keep generic decision parsing, declared-effect checks, error policy, event/outcome/effect capability checks and output transport. Remove only per-tool canonical-shape eligibility gates. `rewrite-output` remains unavailable where the profile/event/outcome cannot support it; native payloads do not create new client capabilities.

Client-provided identity definitions remain supported as `tools.defined.<id>: {description, native, contexts?}`. Remove their input/result/io declarations. Keep collision/namespace/name ambiguity checks and missing-tool diagnostics. MCP references remain open-ended identities resolved through the installed server and native naming template; remove copied MCP operation payload descriptors. Do not add live schema discovery to replace them.

## History assessment

Reviewed current HEAD `43d4f77`, the recent capture/mapping commits and the introduction of canonical shapes.

| Option | Evidence | Assessment |
|---|---|---|
| Branch at `5131080` | Canonical `tool.name` exists; `890bd8f` next introduced version-2 canonical input/results, mapping and rebuild | Closest pre-normalization reference, but loses later typed identities, tools CLI/docs, external profiles, client-defined identities, synthetic migration and fixes. Useful as a source reference, not the implementation base. |
| Revert `88506c1`, `1f329b8`, `68789e3`, `43d4f77` | Read/Grep/delegation mapping and omission-policy commits | Removes recent mappings but leaves shell/read normalization, owner schemas, MCP mapping and rewrite gates. Does not achieve the decision. |
| Revert `890bd8f` plus `6938932`, `87d38b9`, `5f8a631`, `1738b37`, `bc1f91a` and later mappings | Shapes span contracts, runtime, registry, projection, tests and docs; owner identity definitions share changes with shape support | Interleaved later migrations depend on these interfaces. No isolated revert sequence was tested; likely conflicts and loss of retained behavior. Not a simple rollback. |
| Forward simplification from current tip | Retains all validated identity/profile/test work and historical evidence | **Recommended.** Small explicit breaking changes, reviewed diffs and current synthetic tests. Use old versions only for narrowly selected source references. |

No reset, revert, branch checkout, merge, push or consumer edit was executed for this planning task. Continue in the existing isolated worktree; optionally create `codex/tool-identity-native-payloads` from the plan checkpoint if a separately named branch is wanted. Preserve the completion branch tip before implementation. Do not restore entire runtime/profile/test files from an old commit.

## Ordered implementation and commits

### 1. Record the revised architecture decision

- [x] Add ADR-0020 (verify next available number), superseding the payload-shape portions of ADR-0017/0018 while retaining canonical identity and owner identity definitions. Preserve accepted ADR text as history; update the ADR index.
- [x] Update `project.devlang` canonical-contract requirements and `composition.devlang` MCP/profile tool descriptions to distinguish identity from provider-owned schemas. State native payload handling as an explicit exception to the old consumer prohibition on native shapes.
- [x] Add a breaking CHANGELOG entry covering envelope version 3, raw fields/errors, native `updatedOutput`, removed schema exports and removed definition/profile fields. Update architecture intent while labeling implementation still pending.
- [x] Commit the decision/docs slice; no new live capture work.

### 2. Replace canonical payload translation with native transport

- [x] `src/runtime/types.ts`, `input-mapper.ts`: implement the version-3 contract above using `JsonValue`; delete `errorText`, translator invocation and duplicate `tool.native`. Keep name derivation in `tool-name.ts` and event-level profile path mapping.
- [x] `hook-runner.ts`: delete canonical `updatedOutput` reconstruction/drop logic; pass parsed decisions through existing generic effect/output handling. Preserve permission-request allow protection and error policy.
- [x] `runner-config.ts`: remove payload io/MCP descriptor parsing; keep validated identity table. Emit/require runner-config schemaVersion 2 (currently 1) so the new runner rejects old configs with a reinstall diagnostic; this is separate from envelope schemaVersion 3. Coordinate with step 3 so the installed config has one consistent format. Remove `tool-io.ts`; remove array/omission helpers from `json.ts` only after confirming no remaining generic callers. Keep shared read/write path utilities where still used.
- [x] Update `bundled/hooks/block-dotenv-reads/scripts/guard.ts` to inspect native `tool.input` without assuming canonical command/path fields or depending on `tool.native`. Retain deny coverage and truncated-input behavior.
- [x] Replace canonical translation unit tests with native object/array/string/null/error preservation, unknown-name payloads, missing fields, bounds, and full native rewrite transport tests. Exercise copied/installed runtime, not only imported classes.
- [x] Run build/check/test; commit with `!`. Steps 2 and 3 may be one atomic code commit if necessary to keep contract/parser/generated data consistent.

### 3. Remove schema ownership and mapping configuration

- [x] `src/contracts/tools.yaml`: retain id/description catalog; remove all input/result declarations. `tools-codegen.ts` and generated `definitions/tools-catalog.ts`: retain `TOOL_IDS`, `ToolId`, `Tools`, `ToolReference`, `mcpTool`; remove `ToolInputs`, `ToolResults`, `ToolInput`, `ToolResult` and their exports/tests.
- [x] `common.yaml`, `harness.yaml`, `mcp.yaml`; `src/types.ts`, `definitions/tools.ts`, `definitions/mcp.ts`: remove payload field schemas (`toolIoSide` and related field defs), tools.io, tools.mcp.io/inputRoot/resultOmit, defined input/result/io and MCP.yaml tools descriptors. Reject obsolete configuration with actionable migration diagnostics rather than silently ignoring it. Keep identity/name/context fields and name-only MCP overrides.
- [x] `bundled/mcp/{bash,filesystem,github}/MCP.yaml`: remove mirrored operation schemas; preserve commands, settings, dependencies and installation behavior.
- [x] `tool-catalog.ts`, `tool-registry.ts`, `tool-names.ts`, `harness.ts`, `models/harness.ts`: simplify to identity descriptions, resolution and coverage; remove field completeness/shape agreement checks. Retain client-defined identity collision checks. Delete the registry if identity duties fit the existing catalog; otherwise keep a small identity registry with no payload APIs.
- [x] Remove `ToolDescriptorSet` payload plumbing from `render.ts`, hook projection context/emitter/projector, runner-config-builder and profile selector/compatibility classes. Retain dependency closure and effect support checks. Installed `hook.json` carries only necessary identity resolution data, no io/mcpIo/mcpTools.
- [x] All three profile YAML files: remove tools.io payload mappings and unmapped-side declarations. Preserve `hooks.events.*.input` paths and effect output templates: these transport native event values and remain necessary. Preserve name templates and client capability notes.
- [x] `tool-names-doc.ts`: generate identity/availability/context documentation without canonical field/mapping columns. Regenerate both tools artifacts; update catalog/contract/defined-tool and profile checks.
- [x] Remove only shape-specific native regressions in `scripts/profile-checks/hook-tool-after.ts`; retain event/outcome/effect and native rewrite transport checks. Live captures stay archived evidence; they are not ongoing acceptance gates.
- [x] Prepare the resulting `tests/golden/synthetic.json` diff and obtain the existing required user review before accepting it. Do not restore per-client goldens or weaken the synthetic boundary.
- [x] Run build/check/test and commit the validated removal slice.

### 4. Update the consumer migration plan before changing its code

- [x] Revise `/Users/justinfischman/Documents/projects/agent-tool-caching/.plans/canonical-tool-shapes-migration-plan.md`: replace its canonical-shape objective and decision 1; remove the gate requiring all clients/MCP mappings. Do not mark the consumer migration complete.
- [x] Keep migration of HOOK selectors, policy keys and tool dispatch to canonical ids. Retain/refactor native result extraction and rebuilding into explicit consumer adapters selected at the envelope boundary using client identity/capability; do not scatter client branches through policy/cache logic. Keep `opencode-result.ts` functionality until replaced by a tested adapter.
- [x] Preserve complete native results/nontext blocks and handle redundant display/structured text in those adapters. Unsupported shapes decline stubbing with the existing safe fallback; no generic guess from a tool's argument schema. Test adapter shapes where owned by the consumer, plus live model-visible checks only for supported stubbing behavior.
- [x] Native guard/expand input extraction also belongs in adapters; write/edit fields were never supplied by the shared catalog. Update envelope parsing for version 3 and reject unsupported versions explicitly.
- Consumer follow-up (outside installer completion): resolve raw-Claude-direct-input compatibility and minimum installer release before changing/releasing the consumer. Do not relabel current 0.3.0 as version-3 compatible.
- [x] Keep that private `.plans` file private. Implement consumer work separately after installer contract validation; no install/config/service side effects in this planning task.

### 5. Complete documentation and acceptance review

- [x] Update README as affected, `docs/{ARCHITECTURE,definitions,harness-transforms,hooks-design,client-compatibility,tool-names,cli,definition-field-coverage,agent-equipment}.md`, applicable directory READMEs (`src`, definitions/contracts/runtime/lib/hooks/harnesses, scripts/profile-checks, tests and bundled). Keep old release entries/capture records historical; supersede instructions rather than claiming old captures failed.
- [x] Search src/tests/scripts/bundled/requirements/current docs for `ToolTranslator`, payload `ToolDescriptorSet`, `mcpIo`, `mcpTools`, `resultOmit`, `inputRoot`, `ToolInputs`, `ToolResults`, `tool.native`, canonical result/field claims. Every remaining hit must be an intentional migration diagnostic or historical record. Check ordinary shared path helpers independently before deletion.
- [x] Preserve external-profile CLI validation and isolated install/idempotence/remove tests, source neutrality, synthetic-only units, one synthetic golden and generic install/render/status behavior. New tools must require identity mapping only, without captures, mirrored schemas or tool execution.
- [x] Final gates: `npm run build`, `npm run check`, `npm test`, generated artifacts current, `git diff --check`, reviewed golden, full native result round trip through installed runner, no personal config changes. Record actual new counts, commit hashes, risks and next consumer work in the handoff.

## Risks and readiness

YELLOW: this is an intentional breaking API/config removal across runtime, profile definitions and consumers. Runner-config schemaVersion 2 is separate from envelope schemaVersion 3; leave unrelated definition schema versions unchanged. Existing installed runners must be reinstalled/upgraded coherently with handlers; never send version-3 native values to a version-2-only consumer. The user approved the prepared synthetic golden diff and instructed committing it; its exact scope was verified before staging.

Plan is ready for implementation within this scope. Runtime now implements envelope version 3/config version 2 in this change. Golden review is approved and the coordinated implementation is ready for the commit containing this completion record. Consumer release compatibility decisions remain deferred to its baseline gate, not blockers to preparing the installer simplification. No further payload-capture quotas or provider choice are needed to implement this plan.

## Planning checkpoint validation

Documentation-only revision validated with `npm run build`, `npm run check` (73 recorded native regressions), `npm test` (290 passed), and `git diff --check`. These validate the unchanged implementation baseline, not completion of this plan. No golden changed.

## Implementation checkpoint

ADR-0020 committed as `886ca0c`. Forward implementation removes the translator and payload schemas, preserves identity-only registry/resolution and profile APIs, and transports native JSON/replacements. Updated units cover native value preservation and installed/copied runtime transport. Four shape-only native replay checks were removed; 69 native event/effect/source checks remain. The private consumer plan is revised; consumer code remains untouched and its compatibility decisions stay at its baseline gate.

Prepared synthetic golden diff: two hook configs change schemaVersion 1 to 2 and lose tools.io; two tool-io.js installation entries disappear; no other golden output changes. User approved the exact diff through the async question and instructed committing it. No reset/revert or client/provider activity occurred.

Final prepared-implementation checks: `npm run build`, `npm run check` (140 definitions, 3 profiles, 69 native regressions), `npm test` (272 passed; 0 failures/skips/cancellations), and `git diff --check` passed. Generated identities/docs are current. The test run used the prepared golden; the user has now approved it. No runtime changes followed the passing checks.

Completion: installer contract, docs, native/synthetic checks and reviewed golden are complete. Private consumer plan is revised; consumer code remains untouched. No revert, merge, push or release.
