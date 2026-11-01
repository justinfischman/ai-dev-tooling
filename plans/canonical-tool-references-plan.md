# Canonical tool references at contract boundaries

Status: Historical

Superseded by [canonical-tool-identity-native-payloads-plan.md](canonical-tool-identity-native-payloads-plan.md). Canonical identity work is retained; unfinished universal shape/capture and consumer-removal gates are cancelled. Existing implementation is still present pending the replacement plan. The record below is historical.

Goal: every object has one canonical tool name, and anything that implements a contract (agent, hook, plugin, runner consumer) refers to tools only through a catalog, `$tools.<id>…`, and receives and returns canonical names and shapes. The runner translates to and from native names and shapes using profile data. Client-specific parsing exists only in `src/harnesses/*.yaml`.

Execution rules (repository and standing rules):

- Complete each phase, with its gate, before the next. Pilot before broad application. This plan is read-only during execution except the progress checkboxes, the Status line and the Decision log.
- Gate for every phase that changes code: `npm run build`, `npm run check`, `npm test`.
- No harness names in `src/` (`tests/harness-agnostic.test.ts`). Strict TypeScript, no `any`, no `@ts-ignore`. Tests use temp roots, never `~/.agents`. Do not relax a contract to fit old data.
- Any `tests/golden` diff needs the user's review before it is accepted.
- Tests cover the generic code and the contracts, never a real harness: no test loads `src/harnesses/*.yaml`, names a harness, a native tool name or a captured client payload. Tests use the fake profile `tests/fixtures/profiles/synthetic.yaml` (or inline data) so the setup is controlled. Whether a real profile is correct is a CLI/`npm run check` validation (`ai-dev-tooling tools --harness <name> --check`, `npm run check`), not a test (user direction, 2026-11-01). Captured fixtures stay evidence for writing profiles, not a test matrix.
- Docs ride with the change that alters behaviour (`docs/`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, directory READMEs). Accepted ADRs are never rewritten.
- Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Breaking phases use a `!` commit with a `BREAKING CHANGE` footer.
- Line numbers come from a read before this plan was written; re-check each before editing.

## Verified problem

- Tools are string literals, `client:read` and `mcp:filesystem.list_directory` (`bundled/agents/change-planner/AGENT.yaml:17-28`), parsed by `src/hooks/profile/tool-ref.ts`.
- Each profile repeats the native mapping in several `$map` blocks that disagree. `client:write` is `[write, edit]` in the OpenCode hook selector but `edit` in its permissions map (`src/harnesses/opencode.yaml:27-35`, `:353-368`). Claude Code's hook selector lacks the agent-only operations (`claude-code.yaml:21-35` against `:250-275`). Codex maps four operations (`codex.yaml:29-32`).
- `tool.name` is documented canonical (`src/runtime/types.ts:31`) but is mapped straight from the native field (`claude-code.yaml:41`). `tool.input` and `tool.result` are native-shaped (`src/runtime/input-mapper.ts`).
- Consequence: `agent-tool-caching` keeps per-client name sets and a full OpenCode result parser (`../agent-tool-caching/src/tool-names.ts`, `opencode-result.ts`).

## Catalog syntax (decided)

| Reference | Meaning |
|---|---|
| `$tools.shell` | the canonical tool, in lists and selectors |
| `$tools.shell.native` | native name(s) for the current client (profile templates only) |
| `$tools.shell.input.command`, `$tools.shell.result.stdout` | canonical field paths |
| `$tools.mcp.<server>.<operation>` | an MCP tool |

An unknown tool or field fails planning. Names containing a dot, or any character the syntax cannot carry, use one defined escape rule. `$tools.…` references replace the `client:<op>` / `mcp:<server>.<op>` strings; the two forms do not coexist, because `agent-tool-caching` is the only other user.

## Phase 1: single source and catalog

- [x] 1. Add a required profile block `tools` in `src/contracts/harness.yaml`: `operations` (catalog id to native name(s), or `null` with a `note`), `mcp` (one native template), and named variants (matcher, permission key, agent allowlist) as explicit data.
- [x] 2. Catalog contract `src/contracts/tools.yaml` (ids, descriptions, deprecated aliases) and typed ids in `src/definitions/tools.ts` (`ToolId`, `TOOL_IDS`, checked against the YAML by test). Per-tool input and result schemas are not guessed here: they need the captured payloads and move to Phase 3 (see Decision log, step 11).
- [x] 3. The directive engine resolves `$tools.<id>…` in profile templates and hook selectors through a closed bound object (`ConfigFile.bind(name, value, true)`); an unknown id or alias fails planning. `$tools.<id>` in agent and hook definitions is parsed by the Phase 2 resolver (step 5), because definitions are data, not templates.
- [x] 4. Rewrite the `$map`/`$else` blocks to reference the `tools` block. Pilot on one profile and compare with `tests/golden`; review any diff with the user. Then the other two.
- [x] Gate: build, check, test.

## Phase 2: replace the string selectors (breaking)

- [x] 5. Contracts (`agent`, `hook`, and plugin and command where they list tools) accept only `$tools.…`. Replace `tool-ref.ts` with a catalog resolver; remove the `client:`/`mcp:` pattern.
- [x] 6. Migrate every bundled agent and hook, fixture and golden input.
- [x] 7. Planning reports an unknown reference with the list of valid ids.
- [x] Gate: build, check, test, and the user's review of the `tests/golden` diff (approved 2026-11-01).

## Phase 3: canonical envelope (breaking)

- [x] 8. `tool.name` becomes the catalog id, resolved by the runner (`src/runtime/tool-name-resolver.ts`); `tool.nativeName` stays.
- [x] 9. `tool.input`, `tool.result`, `tool.error` carry canonical shapes; the raw payload moves to `tool.native` (kept one version).
- [x] 10. A native tool with no catalog entry arrives as an opaque tool with `nativeName` set, never as a silent mismatch.
- [x] 11. Canonical input and result schemas per tool in `tools.yaml` (first scope: `read`, `write`, `edit`, `shell`, `grep`, `glob`, `webfetch`, `websearch`, the portable operations, MCP text; others opaque `{text}`), derived from `tests/fixtures/hooks/*.json` and the `agent-tool-caching` captures. Then a declarative `tools.io` mapping in the profile: native path per canonical field (for example OpenCode `content[*].text`, `output.output`).
- [x] 12. `rewrite-output`: a hook returns a canonical result; the runner rebuilds the native shape and keeps the profile's keep-consistent fields. Planning rejects `rewrite-output` for a tool that cannot round-trip.
- [x] 13. Bump the envelope `schemaVersion` to 2.
- [x] Gate: build, check, test, and the user's review of the `tests/golden` diff (approved 2026-11-01).

## Phase 4: typed catalog for code

- [x] 14. Generate the typed `Tools` catalog at build time (`Tools.shell.name`, input and result interfaces). Hooks and plugins import it; no native names in code.
- [x] Gate: build, check, test.

## Phase 5: command and guards

- [x] 15. CLI `tools` command: `--harness`, one or more catalog ids, `--reverse <native>`, `--json`. Generic code in `src/lib/tool-names.ts`; `tests/tools-command.test.ts`.
- [x] 16. Coverage check, run by `npm run check` and `tools --harness <name> --check` (`toolCoverageProblems`, unit-tested with inline data): every tool used by bundled definitions is mapped or `null` in every profile; every catalog tool has an `io` mapping or is declared opaque; unknown entries fail.
- [x] 17. Literal guard, run by `npm run check` over the profiles (`toolLiteralProblems`, unit-tested with the fake profile): fail on native tool names or old selector strings in `src/`, `bundled/` and plugin code outside profile YAML.
- [x] 18. Conformance: generic tests with synthetic profile data prove the same canonical envelope comes out whatever the profile maps (no per-harness test; see execution rules).
- [x] 19. Round-trip tests for `io` with synthetic profile data (the generic `ToolTranslator`), not per-client fixtures.
- [x] Gate: build, check, test.

## Phase 6: generated reference

- [x] 20. Generate `docs/tool-names.md` (names and io mappings per client) from profile data, with a `--check` mode so a stale table fails the build.

## Phase 7: documentation and requirement propagation

- [x] 21. ADR 0017, "Canonical tool references and shapes at contract boundaries". It supersedes the selector parts of ADR-0005 and ADR-0012; no accepted ADR is rewritten. Update `docs/adr/README.md`.
- [x] 22. `project.devlang`: requirement block `canonical-contracts` and a line under `harness-agnostic`. Add the tool-reference rule to `composition.devlang`.
- [x] 23. `AGENTS.md` hard rule: contract implementers reference tools via `$tools.…` and never branch on client; replace the "Agent tools are prefixed" line.
- [x] 24. Docs with the corrected `tool.name` meaning and the principle stated: `docs/hooks-design.md`, `client-compatibility.md`, `harness-transforms.md`, `definitions.md`, `agent-equipment.md`, `ARCHITECTURE.md`, `cli.md`, `definition-field-coverage.md`; `src/hooks/README.md`, `src/runtime/README.md`, `src/harnesses/README.md`, `bundled/README.md`; `CHANGELOG.md` (BREAKING CHANGE).
- [x] 25. Update the `devlang` skill and any hook or agent authoring skill or reference under `bundled/` to use `$tools.…` only. Report any stale skill left unchanged.

## Phase 8: first consumer

- [ ] 26. In `agent-tool-caching`, as a separate change in that repo, replace `tool-names.ts` and `opencode-result.ts` with one extractor over the canonical shapes.

## Sequencing and risks

- Phases 1–2 are the largest diff. Ship them, plus Phase 5's guards, before Phase 3.
- Breaking: contracts, envelope `tool.name`/`input`/`result`, bundled definitions, string selectors.
- Canonical schemas are a commitment. Fields the clients do not expose consistently (for example `exitCode`) are optional in the canonical shape and absent in the `io` mapping.
- Golden diffs from unifying the templates need review.

## Decision log
- Phase 7: ADR 0017 supersedes the selector parts of ADR-0004 (not 0005); step 25 found no native names or old selectors under `bundled/` (the `mcp:<name>` strings there are dependency refs); the user-level devlang skill is outside the repo and unchanged.

- Single catalog is the only source of tool names; `$tools.<id>` replaces `client:`/`mcp:` strings (user decision).
- Contract implementers never branch on client and never name tools directly (user requirement).
- 2026-11-01, Phase 1 pilot: Claude Code goldens were byte-identical after the rewrite, so Codex and OpenCode followed in the same change. Tool objects gained `id` and `native.<context>` rather than a separate `$tools` bound object, because the directive engine cannot look up a key chosen at run time. `$tools.<id>` syntax for definitions is Phase 2 work.
- 2026-11-01: `bash` and `subagent` are deprecated aliases of `shell` and `delegate_agent` in `tools.yaml`, kept only so existing `client:` selectors resolve until Phase 2 removes them. Profiles may not map an alias.
- 2026-11-01: Codex maps only `shell`, `write` and `edit`. The other ids stay unmapped (selectors for them fail as before) until the Phase 5 coverage test forces each to be mapped or marked with a note.
- 2026-11-01: `tool-catalog.ts` reads `tools.yaml` synchronously once, so a loaded `Harness` can resolve tools without awaiting. This departs from the async-I/O rule; revisit if the catalog moves to an async load.
- 2026-11-01: Step 3 re-scoped. `$tools` is a closed bound object over the catalog, usable in profile templates and hook selectors. Definitions (agents, hooks) are not templates, so their `$tools.<id>` strings are parsed by the Phase 2 resolver, not the engine. Canonical input and result schemas moved to Phase 3 step 11, since they must come from captured payloads, not guesses (user direction: finish steps 2 and 3 first).
- 2026-11-01, Phase 2: no escape syntax is needed for dotted names. An MCP server name never contains a dot, so in `$tools.mcp.<server>.<operation>` the first dot after `mcp.` ends the server and the rest, dots included, is the operation. `mcp` is a reserved namespace, not a tool id. Aliases were removed. The golden diff is mechanical (selector spelling in the embedded canonical copies, one note, and the OpenCode hook digest, which hashes the hook definition); no native output changed. Gate is open until the user reviews it.
- 2026-11-01, Phase 3 step 8: the runner derives `tool.name` from `tool.nativeName` using a `tools` table in `hook.json` (`ToolCatalog.nativeNames()`); profiles no longer map `tool.name`. The envelope `schemaVersion` bump (step 13) waits for steps 9, 11 and 12 so the phase breaks once. Known limits: a native name shared equally by two ids (Codex `apply_patch`) is opaque; OpenCode's MCP template `{server}_{operation}` also matches any unlisted native name shaped `a_b`, which would be named `mcp.a.b`. Steps 9, 11 and 12 need captured result payloads that the fixtures hold only for `shell` and `read`, so the schemas cover those first and everything else stays opaque.
- 2026-11-01, Phase 3 steps 9, 11-13: canonical schemas exist for `shell` (`command`; `output`, `stderr?`, `exitCode?`) and `read` (`path`; result `text`, unmapped because no read result was captured). Profiles declare `tools.io` (canonical field to native paths; `$` is the whole value; a list is kept consistent on rewrite). Tools without `io` are opaque: `tool.input`/`tool.result` absent, the client values in `tool.native`. `tool.error` is text (string, an object's `message`, else JSON). The hook's `updatedOutput` is canonical and rebuilt natively from the original result; the compatibility check rejects `rewrite-output` on a selected tool with no `io.<id>.result`. `hook.json` keeps `schemaVersion` 1 (additive); the envelope is 2. `block-dotenv-reads` (selector `all`) now scans `tool.native.input` too. Removed three stray `*.test.ts-E` files from an earlier `sed -i`. Gate open: the `tests/golden` diff (`hook.json` gains `tools.io`; new runner file `tool-io.js`) awaits the user's review.
- 2026-11-01, Phase 4: the generated `Tools.<id>` carries `id` (the envelope's `tool.name`) and `reference` (`$tools.<id>`), not a single `name`, because the two differ. The generated file is committed and `npm run check` fails when it is stale (`scripts/generate-tools.ts --check`); `TOOL_IDS` now comes from it, so `CanonicalTools` no longer checks ids against a hand list.
- 2026-11-01, Phase 5: user direction that tests cover generic code and contracts, not profile implementations, so there are no per-harness tests. Steps 18 and 19 are met by synthetic-data tests of the runner (`tests/hook-runner.test.ts`), plus `tests/tool-names.test.ts` and `tests/tool-literals.test.ts`, which iterate whatever profiles exist. `io.<id>.unmapped` was added so the coverage rule can distinguish a side a client lacks from one not yet mapped. Codex's twelve unmapped ids got notes; Claude Code maps `question` to `AskUserQuestion`.
- 2026-11-01, Phase 5 (revised): user direction that no test uses a real harness. Removed the tests that loaded real profiles; coverage and literal checks moved to `npm run check` and `tools --check`, with their logic unit-tested on the fake profile. Existing tests that still load real profiles (golden tests, `hook-tool-after`, `hook-bundled`, `hook-plugin`, `hook-emitters`, `cli`, `tool-catalog` shipped-profile check) predate this direction and are reported as stale, not rewritten here.

- 2026-11-01 progress review: phases 1–7 are checked complete; phase 8 remains separate consumer work. The follow-up [tool-definition extension plan](tool-definitions-extension-plan.md) has phases 1–3 implemented (phase 3 included in this change); bundled MCP shapes, captured catalog extensions and consumer migration are still pending. Its owner-based registry extends the original catalog-only design; ADR-0017 remains the historical accepted decision, with ADR-0018 still planned.

- 2026-11-01 continuation: the fake-profile test migration is complete (ADR-0019); real-profile regressions are mandatory CLI checks, and the user-approved synthetic golden replaces the per-client files. The owner-defined tool extension has phases 1–4 and 6 implemented. Phase 5 captures are blocked by both available clients’ usage limits, so consumer step 26 remains open.

- 2026-11-01 stopping checkpoint: implementation through `bc1f91a` is validated and committed in the separate worktree. Resume from [canonical-tools-completion-handoff.md](canonical-tools-completion-handoff.md); live captures and consumer decisions remain open, so step 26 is still unchecked.
