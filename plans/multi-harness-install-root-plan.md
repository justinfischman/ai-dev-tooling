# Multiple harnesses in one install root

Status: Complete

Goal: let claude-code, codex and opencode be installed side by side in one project, and add, switch or remove one without touching the others. Today installing a second harness fails with `Directory is managed for claude-code; use a separate directory` (`src/lib/installation.ts:319`) because an install root holds one state file with one `harness`.

Execution rules (repository and standing rules):

- Complete each phase, with its gate, before the next. Pilot before broad application. This plan is read-only during execution except the progress checkboxes and the Decision log.
- Gate for every phase that changes code: `npm run build`, `npm run check`, `npm test`.
- No harness names in `src/` (`tests/harness-agnostic.test.ts`). Strict TypeScript, no `any`. Tests use temp roots (`tests/helpers.ts` fixture), never `~/.agents`.
- Docs ride with the change that alters behaviour (`docs/`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, directory READMEs).
- Line numbers below come from a read on 2026-10-23 and some were approximate. Re-check each before editing.

## Verified facts

- Kinds: `agent, skill, rule, command, plugin, mcp, hook` (`src/types.ts:6`). Command and hook are the newer two.
- State: one file `.ai-dev-tooling/state.yaml`, schemaVersion 3 (`installation.ts:42,64,117,333`). Ownership types: `file`, `block`, `config` (with optional `merge: 'groups'`), `directory` (`installation.ts:15-18`).
- Lock and journal are per root and shared: `.ai-dev-tooling/lock`, `.ai-dev-tooling/journal.json` (`src/lib/storage.ts:9,93,159-181`). `recoverInstallation` reads no state.
- The harness is a parameter only at `planInstall` (`options.harness`). `planRemove`, `planConnect`, `planUpdate`, `installationStatus` and `checkUpdates` take it from the state file (`installation.ts:337,349,364,387,413`).
- Output paths are harness-prefixed (`.claude/`, `.codex/`, `.agents/skills/`, `.opencode/`), and canonical copies sit under each harness's own `definitions/` directory. Merged files are per harness: `.mcp.json`, `.claude/settings.json` (claude-code), `.codex/config.toml`, `.codex/hooks.json` (codex), `opencode.json` (opencode).
- The only shared output is `AGENTS.md`, written by codex (`codex.yaml:244`) and opencode (`opencode.yaml:316`) as one managed block with a single begin/end marker pair (`installation.ts:43-44`).
- Per-state ownership cannot see another harness's `AGENTS.md` block, so a cross-state check is needed.
- Callers outside `src/cli.ts` are tests only (`tests/installation.test.ts` and others).

## Decisions (made)

| # | Decision | Reason |
|---|---|---|
| D1 | State becomes per harness: `.ai-dev-tooling/state/<harness>.yaml`, schemaVersion 4. | Output paths are already harness-namespaced; only the state is single. |
| D2 | Lock and journal stay per root. | Serializes writes across harnesses; recovery stays simple. |
| D3 | `AGENTS.md` is composed from the rules every harness state contributes, and must stay small. | User decision. Separate marker blocks per harness would show rules twice to harnesses that both read `AGENTS.md`. |
| D4 | A legacy `state.yaml` is migrated into `state/<harness>.yaml` in the same transaction that writes the new state. It refuses if the legacy harness differs from the one being installed. | No silent orphaning of managed files. |
| D5 | CLI removals are shipped as deprecated aliases first. Nothing is removed until the Phase 2 verdict table is approved. | Breaking surface. |

## Phase 0: decisions and prerequisites (read-only, no code)

- [x] 0.1 (done 2026-10-23; findings in the Decision log) Read how rule output is rendered and recorded: `render.ts:90-95,~198` (`addFile` with `managedBlock`), `installation.ts:~124` (`block()` rejects a second block), `installation.ts:278-290` (`block` ownership). Answer: does the block hold full rule bodies or references? Measure the current block size for the bundled rules.
- [x] 0.2 Define the composed block (D3): one union keyed by rule name; a rule installed by both harnesses appears once; no per-harness headers; each state records the rule names it contributes; removing a harness drops only rules no other state contributes. If bodies are inlined, propose a compact form and bring it back to the user before changing rendering.
- [x] 0.3 Choose the state path layout and schema 4 fields (`harness` becomes the file key; keep `profileDigest`, `roots`, `items`, `outputs`, `mode`, `scope`). Decide whether `readInstallation` takes a harness or a state path.
- [x] 0.4 Define `status`/`update`/`remove`/`connect` behaviour with no `--harness`: `status` lists every state in the root; mutating commands require `--harness` when more than one state exists, and infer it when exactly one does.
- [x] 0.5 Write ADR-0016 (next after `0015-permission-allow-effect.md`): per-harness state, composed `AGENTS.md`, migration. It supersedes the single-state part of ADR-0007. Add to `docs/adr/README.md`.
Exit: decisions and the ADR written; the user has approved the compact-block approach if rendering changes. (Met 2026-10-23: user chose "ledger + full bodies"; ADR-0016 written as Proposed.)

## Phase 1: core change (pilot: claude-code plus codex, then opencode)

Order within the phase; each step test-first.

- [x] 1.1 `statePath(harness)`; thread the harness through `readInstallation`, `planSnapshot`, `planRemove`, `planConnect`, `planUpdate`, `installationStatus`, `checkUpdates`. Keep `recoverInstallation` unchanged.
- [x] 1.2 Remove the `Directory is managed for X` guard (`installation.ts:319`) and the `planConnect` harness-equality check (`:356`); keep mode and scope checks per harness.
- [x] 1.3 Cross-state ownership check in `planSnapshot`: read every file in `.ai-dev-tooling/state/` and report a conflict when another state owns a path, except the composed `AGENTS.md` block. Harness-agnostic, no harness names.
- [x] 1.4 Composed managed block per Phase 0.2.
- [x] 1.5 Legacy migration per D4, plus a clear refusal message when the harness differs.
- [x] 1.6 Schema 4 reader; reject unknown versions as today.
- [x] 1.7 Tests (temp roots):
  - two harnesses install into one root, including hook, command, rule and mcp kinds
  - removing one leaves the other's files, merged config entries and shared `AGENTS.md` rules intact
  - `status` lists both; `update` and `status --check-updates` are per harness
  - `AGENTS.md` dedupes a rule both harnesses install, and its size stays under the Phase 0.1 measured baseline
  - cross-state path collision reports a conflict
  - interrupted transaction then `recover`
  - legacy migration and the different-harness refusal
  - `tests/installation.test.ts:183,186` state-path assertions updated
- [x] 1.8 Pilot with claude-code plus codex, review, then add opencode.
Gate: build, check, test all green; pilot reviewed before Phase 2.

## Phase 2: CLI review and simplification

- [x] 2.1 Read `src/cli.ts` (HELP, `valueOptions`, `flagOptions`, `allowed` map, the `needsHarness` logic, every case). Produce the verdict table (keep, merge, remove) for every command and flag, with evidence. The table is the deliverable; no CLI change before the user approves it.
- [x] 2.2 Candidates to evaluate (confirmed or refuted in 2.1; see the Decision log):

| Candidate | Overlaps with | Proposed verdict |
|---|---|---|
| `plan` command | `install --dry-run` (same case) | Alias with deprecation warning |
| `disconnect` command | `remove --all` plus a mode check | Merge into `remove` |
| `--update` on `install` and `connect` | `update` command | Remove; `update` is the one path |
| `--replace` | `--update` | Check; merge into `update` if it only overwrites |
| `status --check-updates` | `update --dry-run` | Remove |
| `connect --update` | plain re-`connect` | Remove if `connect` is idempotent |
| `validate` vs `list` | same options and result shape | Check; merge only if `validate` adds nothing beyond errors |
| `--home` vs `--scope`/`--target` | two destination modes, rejected together except `connect`/`disconnect` | Not a removal; simplify `needsHarness` and document two clear modes |
| `usage`, `describe`, `harnesses` | possible scope overlap | Review, no verdict yet |

- [x] 2.3 Add the `status` all-harnesses view (Phase 0.4).
- [x] 2.4 Implement only the approved verdicts: aliases with deprecation notes first; update `HELP` and the `allowed` map; tests for each alias and its warning.
Gate: build, check, test; user approves the verdict table before 2.4.

## Phase 3: docs and finish

Update (stale after this change, per the read of 2026-10-23):

- `docs/ARCHITECTURE.md` (lines ~30, ~96), `src/README.md:~116`, `src/lib/README.md:~19`
- `docs/adr/0007-installation-scopes-and-artifact-connect.md:~18` (mark the single-state part superseded)
- `docs/definitions.md:~369`, `docs/definition-field-coverage.md:~100` (still says schema 3)
- `docs/cli.md`, `README.md`, `CHANGELOG.md` (schema 4 entry; CLI deprecations)
- ADR-0016 and `docs/adr/README.md`

Report only, do not edit: `plans/hooks/*` (historical references to the state path). `project.devlang` may be edited only to add short requirements the user agreed to in conversation (two added under `installation-scopes` on 2026-10-23); line 91 (state path, schema 4) was updated on 2026-10-23 with the user's explicit approval.

- [x] 3.1 Update the docs above in the same changes as the code.
- [x] 3.2 Post-change audit: list stale docs and tests and report them.
- [x] 3.3 Run build, check, test. Flip this plan's `Status:` and add it to `plans/README.md`.

## Risks

- Older binaries will not see the new state location and will treat managed files as unmanaged. Mitigated by the schema bump and migration.
- The composed `AGENTS.md` block is the largest new logic. Fallback: report a conflict unless the content is byte-identical.
- Two harnesses writing concurrently serialize on one lock. Safe, slower.
- Removing a shared `AGENTS.md` rule while another state still owns it needs an explicit test (step 1.7).

## Open items

- Phase 0.1 measurement: how large the composed block is, and whether bodies are inlined.
- Which Phase 2 verdicts the user approves, in particular `plan`, `disconnect` and `--update`.
- codebase-memory-mcp was reindexed by the user after this plan's read. The call-site list in Verified facts has not been cross-checked against the graph.

## Decision log

- 2026-10-23: D1 to D5 recorded. The user chose to compose `AGENTS.md` and asked that it stay small.
- 2026-10-23, Phase 0.1 findings (subagent read plus measurement in a scratchpad temp root, no repo edits):
  - The block holds full rule bodies (`render.ts:160-186`, joined at `:198`). Both profiles set `embedContract: false`. Block order is entity iteration order; there are no per-rule delimiters, so the block is plain text.
  - Bundled rules: 34 (15 always, 2 on-demand, 17 paths). Codex rejects path-scoped rules (`render.ts:182`); opencode accepts all.
  - Size: 17 non-paths rules give 8825 bytes (~2.2k tokens) on codex and 8827 on opencode. Opencode with all 34 rules gives 13458 bytes (~3.4k tokens).
  - The two outputs differ only by a rewritten link (`.agents/skills/devlang/SKILL.md` vs `.opencode/skills/devlang/SKILL.md`), so they are NOT byte-identical. The "byte-identical fallback" in Risks would always conflict.
  - Ownership compares the on-disk block with the content recorded in one state (`installation.ts:276-290`). With two states, each would see the other's changes as "Modified or unmanaged instruction block". The composed block needs one owner or ledger.
  - A heading-keyed union is ambiguous: bodies contain `## ` sub-headings (for example `rule-global`).
  - Not verified: a combined two-harness install and update.
- 2026-10-23: Phase 0 complete. The user chose the ledger with full bodies. Composed block: one marker pair, per-rule delimited sections keyed by rule name, first installed rendering wins, states record rule names and digests. State layout: `state/<harness>.yaml`, `readInstallation(root, harness)` plus a listing function. ADR-0016 is Proposed and becomes Accepted after the pilot.
- 2026-10-23: The user allowed `project.devlang` edits only for short agreed requirements. Added two lines to `installation-scopes` (side-by-side harnesses with own state; composed small AGENTS.md block).
- 2026-10-23: Phase 1a done (1.1, 1.2, 1.3, 1.5, 1.6). Verified by the coordinator: build and check clean, 283 tests pass (9 new in `tests/multi-harness.test.ts`). `readInstallation(root, harness?)` infers a lone state and throws naming the states when there are several; `installationStatuses(root)` lists all. A second owner of the AGENTS.md block is a conflict until 1.4.
- 2026-10-23: Phase 1.4 done and 1.7 tests written (coordinator re-ran build, check, test: 291 pass, no golden changes). Delimiter is one `<!--adt-->` line per section (11 bytes per rule; first design with start and end lines cost about 104 bytes per rule and was rejected as too large). A removal that leaves one contributor of a shared rule re-renders it from that harness. Pilot review (1.8) next.
- 2026-10-23: Phase 2.1 verdict table produced (full evidence in the session scratchpad `cli-verdicts.md`; summary here). Awaiting user approval before 2.4.
  - `plan`: alias then remove (`cli.ts:160-165`; callers `cli.test.ts:25`, `scopes.test.ts:87`, docs `cli.md:16,69`, `README.md:35`, `src/README.md:40`).
  - `disconnect`: alias then remove, into `remove --all` (`cli.ts:180-185`; callers `cli.test.ts:38`, `scopes.test.ts:101`).
  - `validate`: merge into `list` (same case body, always `valid:true`; no tests; docs only).
  - `install --update`: merge, make a same-source change implicit (risky; `installation.test.ts:124-130` asserts the rejection text). `--replace` stays as the single override. `connect --update`: keep for now.
  - `status --check-updates`: keep (refuted: it reports version deltas, `update --dry-run` gives a file plan).
  - `--json`: unused, output is always JSON; alias then remove or keep as a documented no-op.
  - `--home`: keep, and add to the `allowed` map for the commands that currently ignore it silently.
  - Other findings: connect/disconnect always require `--harness` although it is inferable; the default home is per harness (`cli.ts:116`, `docs/cli.md`) and now looks stale; `--source-root`/`--ref` are applied with `--bundled`; the "requires --target" error for connect (`cli.ts:179`) is misleading.
- 2026-10-23: Phase 1 complete. Independent review found no blocking bugs; five findings fixed (shared sections now refreshed by a deterministic primary contributor, so install order does not change the block; rebased state files get the stale-state check; an emptied state file is deleted, which is new behaviour; stray or misnamed files in `state/` are reported by name; HELP shows `--harness`). Coordinator re-ran the gates after the fixes. Known limitation: a non-primary `update` emits the "shared; update --harness <primary>" note whenever its rendering differs (link paths), even if the rule text is unchanged.
- 2026-10-23: The user approved Phase 2 verdicts: `plan` -> `install --dry-run`, `disconnect` -> `remove --all`, `validate` -> `list`, each as a deprecated alias with a warning (not removed yet); plus tidy-only changes (`--home` in the `allowed` map where it is silently ignored, fix the connect "requires --target" error, connect/disconnect infer `--harness` like status/update/remove). Not selected, so out of scope: merging `install --update`, a shared default home, removing `--json`.
- 2026-10-23: Phase 2 done. `plan`, `validate`, `disconnect` are deprecated aliases (one stderr warning each; `disconnect` keeps its connected-mode guard). `--home` is rejected by harnesses, describe, create, list, validate, usage (behaviour change, to be marked in the CHANGELOG). connect/disconnect infer `--harness` from one state in `--home`. Coordinator re-ran gates: 298 pass, no golden changes.
- 2026-10-23: The user approved updating `project.devlang` line 91 to `state/<harness>.yaml`, schema version 4. Done.
- 2026-10-23: Phase 3 done. Docs updated by the documentation maintainer; coordinator re-ran build, check, test (298 pass). ADR-0016 Accepted. Plan Complete. Not committed.
- 2026-10-23: The user approved removing `plan`, `validate` and `disconnect` outright (no deprecation period) and bumping to 0.3.0.
