# Tool definitions carried by their owners, and external profiles

Status: Historical

Superseded by [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md). Canonical identity work is retained; unfinished universal shape/capture and consumer-removal gates are cancelled. Existing implementation is still present pending the replacement plan. The record below is historical.

Follow-up to `canonical-tool-references-plan.md` (ADR-0017). Decisions by the user on 2026-11-01:

1. Replace the per-client goldens with one golden for the fake profile (see `test-fake-profile-migration-plan.md`).
2. The profile validator must accept a profile **file path** (or a named profile), because profiles are meant to be written outside ai-dev-tooling.
3. Extend the catalog with canonical `read` result, `grep` and MCP shapes, so `agent-tool-caching` can drop native shapes.
4. **Whoever makes a tool carries its definition and canonical shape.** That includes the client: a tool the client itself provides is defined by its profile (decision 5).
5. **Clients define the tools they provide** (user, 2026-11-01), beyond the shared catalog. Profiles must not list tools from every MCP server; that does not scale.

## Interpretation

| Object | Action | Evidence / dependency |
|---|---|---|
| Built-in catalog (`src/contracts/tools.yaml`) | Map the existing canonical `read.result.text`; add `grep` input/result and `delegate_agent` input/result; each needs captured payloads from every profile that maps the tool | `read` result is `unmapped` in all profiles today (`src/harnesses/*.yaml`); only `shell`, `read` input have shapes |
| MCP definitions (`bundled/mcp/*/MCP.yaml`, contract `src/contracts/mcp.yaml`) | Add an optional `tools` list: operation name, description and canonical `input`/`result` field schemas (same schema as the catalog) | Implemented in phase 2: optional `tools` in the MCP contract and types |
| Profile `tools.mcp` | One generic mapping for **all** MCP tools: native name template (exists) plus `mcp.io` mapping the MCP protocol shapes (arguments, content blocks) to native paths. No per-server or per-tool entries | MCP results follow the MCP protocol, so one mapping per client suffices; today `tools.mcp.overrides` exists for names only |
| Client-provided tools (`src/harnesses/*.yaml`, profiles outside the package) | A profile may define tools the shared catalog lacks (`tools.defined`): id, description, native names (with contexts), canonical `input`/`result` fields and `io` paths, in one block, using the same descriptor schema as the catalog and MCP | Implemented in phases 2–3: `tools.operations` remains catalog-only; `tools.defined` owns client-provided descriptors |
| Other tool makers (plugins bundling MCPs, future kinds) | Contribute through the same `ToolSource` interface: a source returns tool descriptors (id, fields); the planner merges them | Plugins reference components, so MCP tools reach them through the closure |
| Profile validator | `tools --profile <file>` and `--harness <name>` both work; `check-package` and `tools --check` take either | Implemented in phase 1: `loadHarnessFile(path)` and `tools --profile <file>`; install still uses named package profiles |

## Design

- **Client-defined tools.** `tools.defined.<id>` in a profile: `{description, native, contexts?, input?, result?, io?}`. The id is `<name>` in a namespace owned by the defining profile and referenced as `$tools.<id>`; it must not collide with a catalog id. A definition or hook that uses it works only where a profile defines it; elsewhere planning reports the usual unmapped note, so nothing branches on the client. If a second profile defines the same id, the descriptors (fields) must be identical, else planning fails; when several clients converge, promote the tool to `tools.yaml` and delete the profile definitions (one canonical definition per item). `ToolRegistry` merges catalog, profile-defined and MCP-defined descriptors, so resolution, `tool.name`, `tool.input`/`result`, `tools --check`, `docs/tool-names.md` and the coverage check treat all three the same. The generated typed `Tools` covers the catalog only; client-defined ids are typed through `ToolReference` strings.
- **`ToolDescriptor`** (already in `src/definitions/tools.ts`) is the one shape for a tool definition. The catalog, MCP definitions and any later source produce descriptors. A `ToolRegistry` merges the catalog with the descriptors of the installed/selected closure; ids are `mcp.<server>.<operation>` for MCP tools.
- **MCP.yaml `tools`** (optional): `{<operation>: {description, input: {field: {type, optional?, description}}, result: {...}}}`. Without it the tool is opaque (raw value in `tool.native`), as now. The contract in `src/contracts/mcp.yaml` and the typed `McpDefinition` get the field; the field schema reuses the `toolIoSide`/field defs from `common.yaml` (one definition).
- **Generic MCP mapping in the profile**: `tools.mcp.io: {inputRoot: [<path>], input?: {<field>: [<path>...]}, result: {text: [<path>...]}}` using the same path syntax. The runner applies it to any `mcp.*` name, so no profile ever lists an MCP tool. The canonical MCP result is `{text}` (joined text blocks) first; richer MCP content (images, structured) stays in `tool.native` until a payload is captured.
- **Envelope**: for `mcp.<server>.<operation>` with a declared descriptor, `tool.input`/`tool.result` are the canonical objects; otherwise opaque. The hook runner needs the descriptors at run time, so the installed `hook.json` `tools` table carries the descriptors of the MCP servers in the install (generated from the closure at plan time, not from profiles).
- **Typed catalog for code**: the generated `Tools` stays for built-ins. MCP tools are typed by `mcpTool(server, op)`; a project's own MCP descriptors may be generated into its code by `ai-dev-tooling tools --emit-types <source>` (optional, later).
- **Guard**: `check-package` also verifies each bundled MCP definition's `tools` against the contract; a profile must not contain MCP tool names (`tools.mcp.overrides` keys are rejected unless they only rename).

## Phases

- [x] 1. **Profile file support.** `loadHarnessFile(path)` beside `loadHarness(name)`; `tools --profile <file> [--check]` (done); document in `docs/cli.md`. Tests use inline YAML in a temp dir. Gate: build, check, test.
- [x] 2. **Contract and types.** `tools` field in `src/contracts/mcp.yaml` and `McpDefinition`; `tools.defined` in `src/contracts/harness.yaml` and `ToolsProfile`; `tools.mcp.io` in `src/contracts/harness.yaml` and `ToolsProfile`; parse and validate with fake-profile tests. Gate: build, check, test.
- [x] 3. **Registry and runner.** `ToolRegistry` merging catalog, profile-defined and closure descriptors (identical duplicate definitions accepted, conflicting ones rejected); plan emits MCP descriptors into `hook.json` `tools`; `ToolTranslator` applies `mcp.io` to `mcp.*` names; `rewrite-output` planning check uses the registry. Gate: build, check, test; golden diff to review.
- [x] 4. **Bundled MCP definitions** declare `tools` for the operations hooks or agents need (start with `bash`, `filesystem` read, `github`), shape sourced from the server's published schema, not guessed.
- [ ] 5. **Catalog extension and mapping** (existing `read` result, new `grep` and `delegate_agent` shapes): capture real payloads per client (live), add the fields to `tools.yaml`, map them under each profile's `io`, remove `unmapped` where mapped, regenerate `tools-catalog.ts` and `docs/tool-names.md`. Blocked on captures; record each capture in `plans/results/`.
- [x] 6. Docs: ADR 0018 (tools are defined by their owners; supersedes the catalog-only part of ADR-0017, which is not rewritten), `project.devlang` `canonical-contracts`, `composition.devlang` (mcp object gains `tools`), `docs/definitions.md`, `docs/harness-transforms.md`, `docs/tool-names.md`, CHANGELOG (additive; `!` only if an existing contract changes).
- [ ] 7. Update `../agent-tool-caching/.plans/canonical-tool-shapes-migration-plan.md` decision 1 to "extended"; unblock its Phase 3.

## Progress review — 2026-11-01

Reviewed the commits through `6938932` and the phase-three changes committed as `87d38b9`. Checked phases describe implementation completion; verification and remaining limits are recorded below.

| Phase | Evidence | State |
|---|---|---|
| 1 — external profile files | `a7976ed`; `loadHarnessFile`, `tests/tool-names.test.ts`, `docs/cli.md` | Implemented and committed |
| 2 — contracts and types | `6938932`; MCP `tools`, profile `tools.defined` and `tools.mcp.io`, fake-profile contract tests | Implemented and committed |
| 3 — registry and runner | `src/lib/tool-registry.ts`, catalog/profile loading, render closure → projection → runner config, `src/runtime/tool-io.ts`, `tests/tool-registry.test.ts` | Implemented in `87d38b9`; see continuation below |
| 4 — initial server descriptors | Bash operations, filesystem text reads and GitHub search; provenance in `plans/results/tool-schema-sources.md` | Implemented; client mappings need captures |
| 5 — captured catalog shapes | No new catalog shapes or live mappings claimed | Pending; needs live captures |
| 6 — documentation propagation | Definition, transform, architecture, directory README, composition and changelog updates accompany phases 2–3 | Complete for implemented behavior; ADR 0018 records ownership and mapping limits |
| 7 — consumer migration | Separate repository work | Pending; not verified here |

Phase 3 details verified against source:

- `ToolRegistry.of` combines catalog and profile-defined fields, accepts equal input/result definitions and rejects conflicting fields. Profile loading compares with the package-owned profiles; it does not discover every external profile file.
- `src/lib/render.ts` adds MCP descriptors from the selected dependency closure. Projection passes that registry to compatibility checks and runner-config generation. `hook.json` includes `mcpIo` and `mcpTools` only when the profile has an MCP mapping and the closure declares operations.
- Runtime mappings intersect the operation’s declared field names with the profile’s generic mapping. Unmapped optional fields are omitted; missing or unmapped required fields make that input/result opaque. Undeclared operations remain opaque. Rewrite eligibility needs at least one declared result field mapped and every required result field mapped.
- `tests/tool-registry.test.ts` covers duplicate/conflict handling, defined-tool resolution and coverage, generated documentation, MCP runner-config parsing/translation/rewrite, and rewrite eligibility. The additional synthetic install-to-runner test in `tests/hook-projection.test.ts` exercises actual installation, reads the copied runner config, verifies closure-only descriptors and canonical translation/rewrite, and rejects an unmapped rewrite.
- Whole-argument input mapping is implemented as `tools.mcp.io.inputRoot`, with explicit field mappings overriding root lookup. String-array paths such as `content[*].text` join all string leaves with a newline. Rewrites normalize multiple matching blocks into the first matching block, preserve other content and metadata, and require an original string block. Synthetic tests cover nested/direct arguments, overrides, mixed content, round trips, missing required fields and invalid roots. Live profile mappings still need captured payloads.


Latest verification (2026-11-01, `bc1f91a`): `npm run build` and `npm run check` passed (140 bundled definitions, 3 profiles, isolated installation checks, 69 native-profile/source regressions; generated catalog and tool-name docs current). `npm test` passed all 288 unit tests with no failures/skips/cancellations. `git diff --check` passed. The user-approved synthetic golden replacement and the fake-profile migration are complete. The original phase-three checkpoint had no golden diff; later migration work replaced the per-client goldens with explicit user approval.


## Risks

- Two clients defining the same tool id differently is a planning error by design; the fix is promotion to the catalog, not coexistence.
- Canonical `grep` and MCP shapes are a commitment; only fields every supported client exposes belong in them, the rest optional.
- `hook.json` size grows with MCP descriptors; include only servers in the install closure, and only the operations a definition declares.
- Phase 5 needs live captures from every supported client; without them `read`/`grep` results stay opaque.

## Continuation — 2026-11-01

Work continues on branch `codex/canonical-tools-completion` in a separate managed worktree, with validated commits for install-to-runner coverage, generic argument roots and joined text, external-profile lifecycle checks, initial bundled descriptors, and the user-approved synthetic golden replacement. Phase 6 documentation is complete for implemented behavior; generated tool names remain current without guessed profile mappings.

Live capture prerequisites: the user confirmed authenticated Claude Code and OpenCode are available. An isolated Claude Code Read/Grep attempt returned the account's session limit (reset 17:10 America/Chicago); no tool payloads were captured. This does not satisfy phase 5. No personal settings were changed and no MCP service was launched. Phase 7 and the consumer's native-shape removal remain dependent on those captures and canonical catalog mappings.

The isolated OpenCode attempt also returned a provider usage limit (HTTP 429) before any tool call. Both capture attempts and the exact resumption requirements are recorded in [results/canonical-capture-status.md](results/canonical-capture-status.md). Phase 5 remains pending; no shapes were guessed from failures.

Test migration follow-up is complete under ADR-0019: all unit suites use invented data, the reviewed single synthetic golden is committed, boundary guards are in place, and 69 preserved native-profile/source regressions run from the default package check. The current unit count is 288, all passing. The only remaining extension phases are live-captured catalog/profile mappings (5) and the dependent consumer handoff (7).

Final consistency fix: catalog and profile-defined side mappings reject missing required canonical fields at profile parsing, and their rewrite checks require a complete declared result mapping, matching MCP completeness semantics. Optional fields remain optional.

User-requested stopping point: all implementation changes and this progress record are committed on `codex/canonical-tools-completion`. Start the next chat from [canonical-tools-completion-handoff.md](canonical-tools-completion-handoff.md), which records the worktree, validation, capture blockers, consumer decisions and ordered resume steps.

Continuation availability check: default and explicitly selected free-model OpenCode captures both returned HTTP 429 with zero payloads. Claude Code 2.1.309 was available, but its previously reported 23:10 UTC reset had not arrived. The capture-status record now contains an operation-by-operation acceptance checklist. `read.result.text` already exists; phase 5 must map it from live evidence rather than add a duplicate schema.

Configured-provider breakthrough: OpenCode 2.2.5 with `myprovider/auto` successfully captured Read/Grep after explicitly supplying both the temporary plugin directory and normal provider config. Sanitized evidence is in `results/opencode-2.2.5-read-grep.json`. Read has raw and formatted text copies; Grep has structured matches plus formatted text. Rewrite validation and remaining operations/clients are still pending; phase 5 remains open.

OpenCode Read mapping is now enabled after a successful model-visible rewrite through the generic translator (both `output.content` and `content[*].text`). Capture and rewrite evidence are retained under `results/`, with a native CLI regression. Phase 5 remains partial: other clients and Grep/delegation/MCP still need evidence and mappings.

Read-mapping checkpoint validation: `npm run build`, `npm run check` (70 recorded native/profile regressions), `npm test` (288 passed), and `git diff --check` all passed. Generated tool-name documentation is current; no golden diff.

Grep continuation: successful matched and no-match fixture payloads are recorded in `results/opencode-2.2.5-grep-cases.json`. No-match display text is a real string; structured matches/counts require cleanup on rewrite. The mapping remains gated on live rewrite acceptance.

Grep rewrite experiment accepted omission of structured `output` and `metadata.matches`, and the model returned both replacement markers for matched/no-match results. Implemented a generic `resultOmit` profile option to carry this policy through validated contracts and runner config. Synthetic tests cover cleanup, immutable originals, empty decisions, non-text preservation, MCP propagation and invalid paths. Real mapping and translator-based live confirmation follow in the next checkpoint. Also corrected stale per-real-profile golden guidance in the harness directory README.

OpenCode Grep step is complete: real matched/no-match captures, generic-translator live rewrites with both model-visible markers confirmed, canonical pattern/path/text fields, profile mapping and stale structured-result omission are implemented. Other mapped profiles explicitly retain opaque Grep sides until captured. Two recorded CLI regressions and synthetic installed-runner coverage verify the behavior. Phase 5 remains open for remaining clients, delegation and MCP.

Grep checkpoint validation: `npm run build` passed; `npm run check` passed (140 definitions, 3 profiles, 72 recorded regressions; both generated artifacts current); `npm test` passed all 290 tests; `git diff --check` passed. No golden changed. Next: delegation/MCP captures and remaining client mappings, followed by the dependent consumer migration.

Delegation checkpoint: OpenCode 2.2.5 successful payload and generic-translator rewrite are captured. Canonical prompt/optional agent/description and result text are implemented, with both native response copies rewritten and session/status metadata preserved. Claude delegation remains unmapped. MCP and remaining client coverage keep phase 5 open.

Delegation checkpoint validation: `npm run build`, `npm run check` (73 recorded native regressions), `npm test` (290 passed), and `git diff --check` passed. Generated artifacts are current; no golden changed. MCP captures and remaining client mappings are next.
