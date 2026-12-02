> **Document map (what each file is; all three are untracked and must never be committed):**
> - `docs/generic-transforms-design.md`: the AUTHORITATIVE design. Read-only. Where it is wrong (e.g. sink name `opencodeConfig` is invalid, must be a lowercase slug), the correction is recorded in `docs/harness-transforms.md`, not in the design.
> - `docs/generic-transforms-plan.md`: the original phased plan. Read-only except the §11 status table, which is the live status record.
> - `docs/generic-transforms-handoff.md` (this file): the takeover guide with exact remaining steps and decisions. Update it as phases finish.
> - The committed, user-facing docs are `docs/harness-transforms.md`, `docs/cli.md`, etc. The BACKLOG entry for migrating codex to v2 (v1 deprecation) does not exist yet: it will be created in Phase 7 step 3(d), inside `docs/harness-transforms.md`, because the design and plan cannot be edited.
> - `docs/generic-transforms-support/` (untracked scratch, never commit): `baseline.sh`, `gate-diff.sh` (copies of the `/tmp/adt-gt` scripts) and, after Phase 8, `run8.diff` (the user-approved opencode diff).
> - Final user decisions (2026-12-02) are in section 5: derive `GRANT_TARGET_KIND` from contracts; codex stays v1 but deprecated; the Phase 8 rule-shape question is the only open one.
>
> **STATUS: COMPLETE. NOTHING IS OPEN (2026-12-02).** All phases 1-10 plus a stale-doc cleanup are finished, reviewed once (APPROVE) and gated (355 tests, build, check, claude-code and codex equal baseline, opencode equals the Phase 8 reviewed diff). History was reorganized into 8 commits on `worktree-generic-render-transforms` (tip a519a73, tree identical to the old tip 2a5cebf; local backup branch `backup-pre-squash-generic-transforms`, delete it when no longer wanted). The user decided: no remote, no push, no draft PR (section 5a is cancelled). Merging is a separate step for the user. The Phase 8 diff file is `phase8-opencode.diff`, not `run8.diff`. Do not start any phase from this file.
>
> **Start here** (historical; superseded by STATUS above)
> - All phases done (7, 8, 9, 10: d8db517, 71b579e, 15b21be, 27a4622; these shas now live only in the backup branch).
> - Use the "Brief (paste)" in the phase's section in section 3. Phase 6 is already done (verified); do not redo it.
> - Work only in `/Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms`, one writing agent at a time, never push, never commit `docs/generic-transforms-*.md`, never touch `src/harnesses/codex.yaml`.
> - Gate (section 2, run in order): `npm run build`, `npm run check`, `npm test` (348 pass now), `WT=$PWD bash /tmp/adt-gt/baseline.sh run-<phase>`, `bash /tmp/adt-gt/gate-diff.sh run-<phase>` (4 `==` lines only; NEVER label `baseline`, it is deleted first; if `/tmp/adt-gt` is gone see section 2 "regenerating"), then `node dist/src/cli.js tools --harness claude-code|opencode|codex --check` all exit 0. Fails twice: stop, report.
> - Commit: `<type>(wip): <summary>`, blank line, `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`; explicit paths only.
> - After each phase update only the §11 table of the plan (section 6).

# Generic transforms: handoff for the remaining work (Phases 7, 8, 9, 10)

Written 2026-12-02 for an agent with no prior context. Untracked, never committed. Authoritative design: `docs/generic-transforms-design.md` (read-only). Plan: `docs/generic-transforms-plan.md` (read-only except the §11 status table; §7 phases at lines 149-222, §9 risks at 249, §10 definition of done at 259).

## 1. Objective and current state

Objective: one universal installer whose renderer holds no kind names and no harness names; every kind is a `transforms` entry in a profile; profiles are `schemaVersion: 2` (claude-code, opencode) or legacy `schemaVersion: 1` (codex, lowered by `src/lib/legacy-profile-adapter.ts`).

Where: worktree `/Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms`, branch `worktree-generic-render-transforms`, HEAD `7597a3e`. Nothing is pushed. Run every command with this directory as cwd.

| Commit | Phase | Delivered |
|---|---|---|
| 39abdb3 | 1a | model, adapter, loader |
| a90c57a | 1b | renderer on the model |
| b73c134, 0afff52, d324a60 | 6 | extends, import, registration, `$remove`, loader wiring, merge |
| 9cfaa34 | docs | docs for 1a, 1b, 6 |
| b851756 | 2a | legacy HarnessDefinition retired (the type no longer exists in `src/`) |
| dc640e4, 53b0163, 006b58a | 2 | rule pilot, coverage derivation, `index:`, unsupported variants |
| 3c3263c (+707bd4a merge) | 3 | skill, command, agent |
| 1319ab3 (+2276e34 merge) | 4A | mcp, bundle as transforms entries |
| 70eb988 | 4B | claude-code and opencode to schemaVersion 2 (`dir:`, sinks `mcp-config`, `opencode-config`) |
| 461b163 | 4 fixes | merge-order test, `GRANT_TARGET_KIND`, sink collision errors, v2 install tests |
| 7597a3e | 5 | profile-checker, contract-derived key whitelists (`harnessKeys()` in `src/lib/contracts.ts:147`) |

Verified numbers: 348 tests pass at 7597a3e; `tools --check` exits 0 for claude-code, opencode, codex; baseline gate diff shows only the 4 section headers.

### Phase 6 verified status: DONE and in this branch
Evidence gathered 2026-12-02: `git merge-base --is-ancestor 0afff52 HEAD` succeeds; `git log` shows b73c134, 0afff52, d324a60 ("merge phase 6 extensions") below HEAD; `git branch -a --contains 0afff52` lists this branch (plus phase-5-validation, phase-7-cleanup) and not `main`. `src/lib/extensions.ts` (208 lines) has `registerProfile`:36, `registerPreset`:42, `registerKind`:60, `registerAll`:70, the `extends:`/`import:` resolution errors at :52, :88, and the `--register-profile|--register-preset|--register-kind` flags at :23. `src/lib/profile-merge.ts:44` handles `$remove`. The old plan row said "Merged into the main branch"; that was wrong (merged into the integration branch only, `main` does not contain it). Corrected in §11.

### Verified facts that change the phase scopes
- Codex (`src/harnesses/codex.yaml`, schemaVersion 1) still uses `embedContract` (:52,:69,:76,:85), `companions` (:57), `onDemandPath` (:86), `aggregate` (:88), `supportedActivations`, `resourcePath`, and top-level `bundle:` (:12) and `mcp:` (:94). codex.yaml must never be touched, so every one of these keys and `FileTransform` (`src/types.ts:36-51`, `CompanionTransform` :50) and the adapter per-kind code (`src/lib/legacy-profile-adapter.ts`: `lowerMcp`:153, `lowerBundle`, `legacyBundle`:65) stay. The plan's Phase 7 deletion list is therefore mostly NOT executable (the plan marked it UNVERIFIED). Delete only what a grep proves unused by codex.yaml, the adapter and tests.
- `src/contracts/common.yaml:564-575` (`aggregate`, `embedContract`, `onDemandPath`, `companions`) and `src/contracts/harness.yaml:71` (`bundle`), `:124` (`mcp`) serve codex; keep.
- Kind literals currently found in the three Phase 7 target files: only `src/lib/capabilities.ts:33` (`GRANT_TARGET_KIND = 'agent'`) and its use at :73 (`agent.kind !== GRANT_TARGET_KIND`). `src/lib/render.ts` and `src/models/harness.ts` have none.
- `tests/harness-agnostic.test.ts` is 34 lines, one test ("src/**/*.ts never names a harness profile"), helper `typeScriptFiles` (:9), empty `allowlist` (:8).

## 2. Rules, environment, gate, commit format

Terms: the **coordinator** is the agent that reads this file and runs the phases (it spawns the engineer/reviewer agents, relays results to the user, and updates the §11 table). A phase's engineer agent works only on its brief. If you cannot spawn agents, the coordinator does the work itself, in the same order and under the same limits.

Standing rules: never push, force, or merge to main. Never commit `docs/generic-transforms-*.md` or anything under `docs/generic-transforms-support/` (all untracked; stage explicit paths only, never `git add -A` or `git add docs`). Commit message: `<type>(wip): <summary>` (at most 72 chars), blank line, `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Reviews only for risky phases (Phase 4 done; Phase 8 required). claude-code output must stay byte-identical. Codex stays `schemaVersion: 1` through `src/lib/legacy-profile-adapter.ts` (deprecated, see Phase 7 step 3); `src/harnesses/codex.yaml` is never touched. No `any`, no `@ts-ignore`, source files near 300 lines, no harness names or kind literals in `src/` (`tests/harness-agnostic.test.ts`). Tests use `tests/fixtures/profiles/synthetic-v2.yaml`, `synthetic.yaml`, or inline data; never a real profile. Docs change with each change (AGENTS.md "Documentation must stay current"); Phase 9 sweeps the rest. Fix code, never weaken a contract.

Environment constraints:
- Subagents are pinned to the integration worktree. Parallel worktrees do not work. Run phases sequentially, ONE writing agent at a time, in the integration worktree.
- The bash guard may refuse complex commands, `git -C`, shell variables used as options, and `sed 'Nr file'`; use plain separate commands with cwd = the worktree and spell paths out.
- Tool results over about 4 KB are stored in the agent-tool-cache and subagents cannot read the cache (project-root error). Use `sed -n Np` on small ranges (plan lines are very long; use `| cut -c1-N`), or read files directly. Put agent briefs over about 2000 characters in a file and pass the path.
- Do NOT read any file under `/Users/justinfischman/.claude/jobs/7f717377/tmp/` (volatile, partly stale; `phase-5-7-common.md` is outdated). This handoff supersedes all of them. Everything needed is in this file and `docs/generic-transforms-support/`.
- A previously used Phase 7 engineer agent id `a4d95160541dfcba1` may not exist any more. Try SendMessage to it once; if it errors, spawn a fresh engineer with the Phase 7 brief, and if you cannot spawn agents, do the work yourself.

Gate, run in order, one command at a time, from the worktree. Use a label per phase: `run-7`, `run-8`, `run-9`, `run-10`. NEVER use the label `baseline` for a run: `baseline.sh` does `rm -rf /tmp/adt-gt/<label>` first, so `baseline` destroys the reference.
1. `npm run build`
2. `npm run check`
3. `npm test` (348 pass at 7597a3e; the count may only grow)
4. `WT=$PWD bash /tmp/adt-gt/baseline.sh run-7` (replace the label; run from the worktree after step 1)
5. `bash /tmp/adt-gt/gate-diff.sh run-7` must print exactly four lines, all starting with `==` (content diff, manifest diff, state diff, done), and no diff lines
6. `node dist/src/cli.js tools --harness claude-code --check`, then `opencode`, then `codex`: all exit 0. Output is JSON on stdout: `{"harness": "...", "covered": true, "info": [...]}` (the `info` array is information only). At 7597a3e: claude-code info has the two lines `rule: $rule.activation.mode "always" has no variant; items with it use the default entry` and `... "paths" has no variant ...`; opencode has those two plus `mcp: $mcp.transport.type "sse" declared unsupported: Profile cannot represent SSE transport`; codex has `rule: $rule.activation.mode "paths" declared unsupported: Profile cannot preserve path-scoped rules` and the same sse line. After Phase 7 codex's `info` gains a first line `schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2`; claude-code and opencode do not. After Phase 8 the opencode "has no variant" lines disappear.
Smoke: `/tmp/adt-gt/<label>/codex/fail-install.err` contains "Profile cannot preserve path-scoped rules"; `/tmp/adt-gt/<label>/opencode/sse-install.err` contains "Profile cannot represent SSE transport". A gate that fails twice: stop, report, do not commit. Phase 8 intentionally changes opencode output, so for Phase 8 step 5 shows opencode diff lines by design (see Phase 8).

### Volatile files: regenerating `/tmp/adt-gt` (verified 2026-12-02)
`/tmp/adt-gt/` (scripts and `baseline/`) is in `/tmp` and may vanish. Copies of the two scripts are in `docs/generic-transforms-support/baseline.sh` and `gate-diff.sh` (untracked; they hard-code `/tmp/adt-gt/`; `baseline.sh` defaults `WT` to this worktree and is overridden with `WT=`). To recreate the baseline from the unmodified commit d7750a2 (this exact sequence reproduced the existing baseline: content diff empty, only the installer state files differ):
```
mkdir -p /tmp/adt-gt /tmp/adt-scratch
cp docs/generic-transforms-support/baseline.sh docs/generic-transforms-support/gate-diff.sh /tmp/adt-gt/     (run from the worktree)
git archive --format=tar --output=/tmp/adt-d7750a2.tar d7750a2                                                (run from the worktree)
cd /tmp/adt-scratch && tar -xf /tmp/adt-d7750a2.tar
ln -s /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms/node_modules /tmp/adt-scratch/node_modules
cd /tmp/adt-scratch && npm run build
WT=/tmp/adt-scratch bash /tmp/adt-gt/baseline.sh baseline                                                    (this is the only run allowed to use the label baseline)
```
(`git archive` replaces `git worktree add`, which the sandbox may refuse.) Run each line as a separate command. Never run `git archive` output into the repo.

## 3. Remaining phases (Phase 6 is done; order: 7, 8, 9, 10, sequential)

### Phase 7: agnostic guard, GRANT_TARGET_KIND from contracts, v1 deprecation, fixture cleanup
Agent type: engineer (write-code plus write-tests). Ownership (may edit): `tests/harness-agnostic.test.ts`, `src/lib/capabilities.ts`, `src/lib/binding-providers.ts`, `src/lib/render.ts` (only the `effective(...)` call at :79), `src/lib/contracts.ts`, `src/contracts/agent.yaml`, `src/contracts/README.md`, `src/models/harness.ts`, `src/lib/harness.ts`, `src/types.ts`, `src/lib/legacy-profile-adapter.ts` (header comment only), `src/lib/profile-checker.ts`, `src/cli.ts` (only the two `const info =` lines at :174 and :184), `docs/harness-transforms.md` (deprecation section), `tests/capabilities.test.ts`, `tests/cli-profile-check.test.ts`, `tests/profile-check.test.ts`, `tests/helpers.ts`, `tests/package.test.ts`, `tests/tool-names.test.ts`, `tests/golden/synthetic.json`, `tests/README.md`, `src/lib/README.md`. Not owned: every `src/harnesses/*.yaml` (NEVER touch `codex.yaml`), all other docs (Phase 9), `common.yaml`/`harness.yaml` except to delete a key proven unused.
Depends on: Phase 5 committed (7597a3e). Must precede Phase 8. Gate label: `run-7` (never `baseline`).

Decisions already made by the user (no question remains for Phase 7): (1) derive `GRANT_TARGET_KIND` from the contracts, no allowlist; (2) codex stays `schemaVersion: 1` through the adapter for now but v1 is DEPRECATED and will be deleted soon; (3) only code proven unused is deleted.

Checklist, in this order:
1. Contract marker for the grant target (replaces `src/lib/capabilities.ts:33` `GRANT_TARGET_KIND = 'agent'`, its doc mention at :69 and use at :73). Exact mechanism:
   - [ ] `src/contracts/agent.yaml`: add the top-level key `grantTarget: true` (top-level keys today: `schemaVersion` :1, `kind` :2, `directory` :3, `layout` :4, `nativeFields` :27, `definition` :35). No other contract has it.
   - [ ] `src/lib/contracts.ts`: add `grantTarget?: boolean` to `DefinitionContract` (:14); in `loadContract` (:26-42) read `raw.grantTarget` (throw `Invalid package contract: <kind>` when present and not a boolean) and include it in the returned object. Add `export function pickGrantTarget(contracts: readonly { kind: Kind; grantTarget?: boolean }[]): Kind` (returns the single marked kind; throws `Exactly one contract must set grantTarget: found <list>` for zero or several) and `export async function grantTargetKind(): Promise<Kind>` = `pickGrantTarget(await Promise.all(KINDS.map(loadContract)))`.
   - [ ] Get the kind to the renderer without changing the sync `render(selection, harness, destination)` at `src/lib/render.ts:173-175` and without touching the static `BindingProviders.registered` map (`src/lib/binding-providers.ts:59`; providers stay stateless): add a required last constructor parameter `grantTarget: string` to `Harness` (`src/models/harness.ts:28`, which today is `(profile, digest, filePath = '', registry?)`) stored as `public readonly grantTarget: string`; the two async constructors `src/lib/harness.ts:29` and `:42` pass `await grantTargetKind()`; `forScope` at `src/models/harness.ts:58` passes `this.grantTarget`; the three test call sites `tests/helpers.ts:79`, `tests/package.test.ts:70`, `tests/tool-names.test.ts:16` pass `await grantTargetKind()` (the test callers are already async). The contract read therefore happens when a profile is loaded, long before `render()` runs.
   - [ ] `BindingProvider.effective` (`src/lib/binding-providers.ts:17`) gains a third parameter `grantTarget: string`; `EffectiveToolsProvider.effective` (:37) passes it to `effectiveTools`; the only caller `src/lib/render.ts:79` passes `this.harness.grantTarget`. `src/lib/capabilities.ts`: delete the constant, `effectiveTools(agent, items, grantTarget: string)` compares `agent.kind !== grantTarget`, update the doc comment. Verify with `grep -rn "effectiveTools\|\.effective(" src tests`.
   - [ ] Tests, add to `tests/capabilities.test.ts` (new): `pickGrantTarget` returns the marked kind for one marker, throws for zero and for two (inline objects, no files); `grantTargetKind()` returns `'agent'` for the shipped contracts; `effectiveTools({kind:'skill',name:'s'}, items, 'agent')` returns only its own capabilities and `effectiveTools(..., 'skill')` receives grants. The existing end-to-end scope assertion is `tests/skill-grants.test.ts:152` ("a * granter lends nothing to a bound non-agent kind"); it must stay green unchanged.
2. Kind-literal guard:
   - [ ] In `tests/harness-agnostic.test.ts` (34 lines; helper `typeScriptFiles` :9, empty `allowlist` :8) add test "render, model and capabilities hold no kind literals": for `src/lib/render.ts`, `src/models/harness.ts`, `src/lib/capabilities.ts` fail on quoted literals (single, double, backtick) naming any kind (derive the list from `KINDS` in `src/types.ts`, not a hand-written list) and on `.kind ===` / `.kind !==`. Adapter files are excluded. The message lists `file:line`. Keep the allowlist empty.
   - [ ] Prove it fails: temporarily add `'rule'` to `src/lib/render.ts`, run `npm test`, see the failure, revert, rerun green; report both runs.
3. Deprecate schemaVersion 1 (user decision, exact items a-e):
   - [ ] (a) Header comment at the top of `src/lib/legacy-profile-adapter.ts`: deprecated, scheduled for removal, removal needs `codex.yaml` migrated to v2. The info line: ONE function, `export function schemaVersionNotes(schemaVersion: number): string[]` in `src/lib/profile-checker.ts`, returning `['schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2']` for 1 and `[]` otherwise. It prints to STDOUT as the first entry of the `info` array of the `tools --check` JSON (exit code stays 0, nothing on stderr). Two entry points reach it: (i) `tools --profile <file> --check` (`src/cli.ts:165-175`): `ProfileChecker.notes()` (:68) returns `[...schemaVersionNotes(this.definition.schemaVersion), ...(this.applies ? [...] : [])]`, i.e. the v1 line is added before the `applies` v2-only gate at `profile-checker.ts:48`; (ii) `tools --harness <h> --check` (`src/cli.ts:182-186`): change `const info = profile.model.coverageInfo();` to `const info = [...schemaVersionNotes(profile.schemaVersion), ...profile.model.coverageInfo()];` (`Harness.schemaVersion` is `src/models/harness.ts:16`). `codex.yaml` stays untouched: `tools --harness codex --check` now prints the new line first, then its two existing lines (quoted in section 2, gate step 6).
   - [ ] (b) Documentation: in `docs/harness-transforms.md` add a "schemaVersion 1 deprecation" section with the migration steps (move `transforms.*` to the six-kind layout, convert top-level `bundle:`/`mcp:` to transforms entries, add `dir:` and named `sinks:`, drop `embedContract`/`aggregate`/`companions`/`onDemandPath`, then run `tools --profile <file> --check`). `docs/ARCHITECTURE.md` and `CHANGELOG.md` are Phase 9 (section 4).
   - [ ] (c) Print NO deprecation text during install/update/status (gate step 5 needs byte-identical output) and do NOT touch `codex.yaml`.
   - [ ] (d) Create a BACKLOG entry "migrate codex.yaml to v2, then delete src/lib/legacy-profile-adapter.ts, the v1 keys in common.yaml and the v1 test fixtures". The design and plan are read-only, so create it in `docs/harness-transforms.md` under the deprecation section (this entry does not exist yet; Phase 9 links it from ARCHITECTURE/the new ADR).
   - [ ] (e) Tests: in `tests/cli-profile-check.test.ts` (pattern at :14-18: `cli(...)` runs `tests/fixtures/cli.js`) write an inline `schemaVersion: 1` profile to a temp file and assert the stdout JSON `info` contains the exact line for `tools --profile <file> --check`, and that the synthetic-v2 profile's check output does not; in `tests/profile-check.test.ts` unit-test `schemaVersionNotes(1)` and `schemaVersionNotes(2)`. Tests never name a real profile; the `--harness codex` path is verified once by the CLI run in gate step 6.
4. Deletions and fixtures:
   - [ ] Codex still uses `aggregate`, `embedContract`, `onDemandPath`, `companions`, `supportedActivations`, `resourcePath`, `bundle:`, `mcp:` (section 1), so they stay. Delete a type, key or schema entry only when `grep -rn` over `src/`, `tests/` and the three profiles shows zero users; record each grep in the report. Expect little or nothing.
   - [ ] Move shared tests onto `tests/fixtures/profiles/synthetic-v2.yaml`. `synthetic.yaml` is still read by `tests/helpers.ts:70` and `tests/extensions.test.ts:59`; keep it for adapter and deprecation tests; remove it only if nothing reads it afterwards. Update `tests/golden/synthetic.json` only if output changes and explain why.
Docs in this phase: `tests/README.md:25` (harness-agnostic row) and `:14` if `fakeHarness` changes; `src/lib/README.md` rows for `capabilities.ts` (:13) and `contracts.ts`; `src/contracts/README.md` (the `agent.yaml` row: `grantTarget`); `docs/harness-transforms.md` deprecation section.
Exit: gate 1-6 green with label `run-7`; step 5 shows headers only; the kind-literal test proven; `tools --harness codex --check` exits 0 and its `info` starts with the deprecation line; commit `refactor(wip): phase 7 contract grant target, kind guard, v1 deprecation`.
Brief (paste):
```
Work ONLY in /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms (cwd), branch worktree-generic-render-transforms. No other agent writes. Read ONLY docs/generic-transforms-handoff.md sections 1, 2 and "Phase 7" and follow its checklist in order (do not read /Users/justinfischman/.claude/jobs/*).
1) Replace GRANT_TARGET_KIND (src/lib/capabilities.ts:33) with a contract marker: grantTarget: true in src/contracts/agent.yaml, read by src/lib/contracts.ts (pickGrantTarget, grantTargetKind), stored on Harness.grantTarget (constructor param, set in src/lib/harness.ts), passed as 3rd arg of BindingProvider.effective and effectiveTools; tests in tests/capabilities.test.ts.
2) Add the kind-literal guard to tests/harness-agnostic.test.ts for render.ts, models/harness.ts, capabilities.ts (empty allowlist); prove it fails with a temporary literal, then revert.
3) Deprecate schemaVersion 1 exactly as items a-e: header comment in legacy-profile-adapter.ts; schemaVersionNotes() in profile-checker.ts wired into ProfileChecker.notes() and src/cli.ts:184 (stdout JSON info, first entry "schemaVersion 1 is deprecated and will be removed; migrate to schemaVersion 2"); docs/harness-transforms.md section with migration steps and backlog entry; NO text in install output; NEVER touch src/harnesses/codex.yaml.
4) Delete only code proven unused (grep proof in the report). codex.yaml still uses aggregate, embedContract, onDemandPath, companions, bundle, mcp.
Strict TS, no any/ts-ignore, files near 300 lines, tests synthetic only. Gate = handoff section 2 with label run-7 (NEVER label baseline): build, check, test, WT=$PWD bash /tmp/adt-gt/baseline.sh run-7, bash /tmp/adt-gt/gate-diff.sh run-7 (headers only), three tools --check. Fails twice: stop and report.
Commit explicit paths only (never docs/generic-transforms-*): refactor(wip): phase 7 ... + blank line + Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>. Never push. Report <=20 lines.
```

### Phase 8: opencode capsule index and `!= 'always'` (deliberate, reviewed change; plan lines 208-213)
Agent type: engineer to implement, then an independent reviewer (`architecture-reviewer` or `code-reviewer`, see "Reviewer"). Ownership: `src/harnesses/opencode.yaml` (the `rule:` entry at :100-115 only), synthetic tests, `docs/harness-transforms.md`, `docs/client-compatibility.md`, `CHANGELOG.md`. claude-code and codex untouched. `src/lib/profile-sections.ts` only if the reviewer demands it (the deferred `append` skip becomes moot, see below).
Depends on: Phase 7 committed. Gate labels: `run-8-before`, `run-8-after` (never `baseline`).

Exact change to `src/harnesses/opencode.yaml:100-115` (verified at 7597a3e). The base entry is the always-on entry: it aggregates into `AGENTS.md`; the variant is the capsule. Today the variant is selected only for `on-demand`; after the change it is selected for every non-always rule, and the variant carries the capsule index.
BEFORE (two comment lines omitted):
```
  rule:
    resources:
      path: "{dir}/rules/{name}"
    path: AGENTS.md
    sink: aggregate
    entrypoint: true
    append:
      - when: $rule.activation.mode == 'paths'
        text: { $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }
    variants:
      on-demand:
        when: $rule.activation.mode == 'on-demand'
        sink: file
        path: "{dir}/rule-capsules/{name}/RULE.md"
```
AFTER:
```
  rule:
    resources:
      path: "{dir}/rules/{name}"
    path: AGENTS.md
    sink: aggregate
    entrypoint: true
    variants:
      capsule:
        when: $rule.activation.mode != 'always'
        sink: file
        path: "{dir}/rule-capsules/{name}/RULE.md"
        index:
          file: AGENTS.md
          globs: $rule.activation.paths
```
Notes: `index:` is an object, not the plan's string shorthand `index: AGENTS.md` (`src/lib/transform-parser.ts:140-152` rejects non-maps; fields `file` required, optional `heading` default `on-demand-rules`, `intro`, `limit`, `globs`: `src/models/transform-model.ts:12`, `src/contracts/common.yaml` `harnessIndex` ~:340). `!=` is supported by the expression engine (`src/models/config-file-template.ts:26`) and by coverage (`transform-model.ts:50`). The `append:` block is removed from the base because after this change the base only renders `always` rules, so its `mode == 'paths'` branch is dead; the globs now appear in the index line (`(applies to: ...)`). Whether the capsule file itself should still carry an "Applies to" line is the one point the reviewer must judge (default: no). The variant is renamed from `on-demand` to `capsule` because it no longer means only on-demand; if the engineer finds a test or doc that names the variant `on-demand`, keep the old name instead and report it.

Checklist:
- [ ] Before editing: `WT=$PWD bash /tmp/adt-gt/baseline.sh run-8-before` (run from the worktree after `npm run build`). The reference sizes from the baseline (d7750a2): opencode `AGENTS.md` in `/tmp/adt-gt/baseline/opencode/home/AGENTS.md` is 14994 bytes, 291 lines, with 17 "Applies to:" lines (so 17 `paths` rules). Record the same numbers from `/tmp/adt-gt/run-8-before/opencode/home/AGENTS.md`.
- [ ] Edit `src/harnesses/opencode.yaml` as above. Run `npm run build`, then `WT=$PWD bash /tmp/adt-gt/baseline.sh run-8-after`.
- [ ] `diff -r -x state -x '*.manifest.txt' /tmp/adt-gt/run-8-before /tmp/adt-gt/run-8-after > docs/generic-transforms-support/run8.diff` (untracked scratch; non-zero exit is expected). The diff must touch only `opencode/` (claude-code and codex directories identical).
- [ ] Measure: `AGENTS.md` bytes and lines before/after, the size of the generated `## on-demand-rules` section (design estimate ~3 KB for 19 rules, unmeasured), which rules move out of `AGENTS.md` into capsules (the 17 paths rules plus the on-demand ones), and that `(applies to: ...)` globs appear in index lines. `tools --harness opencode --check` exits 0 and its `info` no longer lists `$rule.activation.mode "paths" has no variant`.
- [ ] Confirm `bash /tmp/adt-gt/gate-diff.sh run-8-after` shows differences only under opencode; claude-code and codex manifest diffs empty.
Tests: synthetic coverage of `!= 'always'` plus `index:` with `globs` in a synthetic-v2 variant (inline edit as in `tests/render-rule-pilot.test.ts:49-52` and `tests/profile-v2-install.test.ts:63`); no real-profile tests.
Docs: `docs/harness-transforms.md`, `docs/client-compatibility.md`, `CHANGELOG.md` entry describing the change for opencode users.
Stop before committing. DO NOT COMMIT until all three hold: (1) independent reviewer approved, (2) the user explicitly approved the diff, (3) gate green.

Approval procedure (the coordinator = the agent running the phases):
1. Show the user the diff in chat: print the summary numbers, `git diff -- src/harnesses/opencode.yaml`, and the contents of `docs/generic-transforms-support/run8.diff` (head 80 lines plus counts of files changed/removed/added); say where the full diff is.
2. WAIT for the user's explicit written approval ("approved" or equivalent). Silence or a rate-limit reset is not approval. If the user asks for changes, edit, re-render, regenerate `run8.diff`, show again.
3. Reviewer: spawn with the Agent tool, `subagent_type: architecture-reviewer` (or `code-reviewer`; if neither exists use `general-purpose`), prompt = the "Reviewer brief" below. Independent means it did not write the change. Fix any finding the reviewer rates blocking, rerun the gate once, then ask the user.
4. After approval: commit explicit paths (`src/harnesses/opencode.yaml`, the changed tests and docs, `CHANGELOG.md`), message `feat(wip): opencode capsule index for non-always rules`. Keep `docs/generic-transforms-support/run8.diff` untracked; Phase 10 compares against it.
Exit: reviewer and user approved; size numbers reported; build/check/test green; `tools --harness opencode --check` exits 0; committed.
Brief (paste, engineer):
```
Work ONLY in /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms (cwd). No other agent writes. Read ONLY docs/generic-transforms-handoff.md sections 1, 2 and "Phase 8" (do not read /Users/justinfischman/.claude/jobs/*).
Goal: DELIBERATELY change opencode output by replacing the rule entry in src/harnesses/opencode.yaml:100-115 with the AFTER YAML in the handoff (variant capsule, when: $rule.activation.mode != 'always', index: {file: AGENTS.md, globs: $rule.activation.paths}; remove the append block).
Run: npm run build; WT=$PWD bash /tmp/adt-gt/baseline.sh run-8-before (before editing); edit; npm run build; WT=$PWD bash /tmp/adt-gt/baseline.sh run-8-after; save diff -r -x state -x '*.manifest.txt' /tmp/adt-gt/run-8-before /tmp/adt-gt/run-8-after to docs/generic-transforms-support/run8.diff. NEVER use the label baseline.
Report: AGENTS.md bytes/lines before and after, size of the on-demand-rules section, which rules moved to capsules, that (applies to: globs) appear. claude-code and codex must be unchanged. Add synthetic tests only. Update docs/harness-transforms.md, docs/client-compatibility.md, CHANGELOG.md.
DO NOT COMMIT. Run npm run check, npm test, tools --check for the three harnesses, then return the diff summary; the coordinator gets the reviewer's and the user's approval first.
Report <=20 lines.
```
Reviewer brief (paste into the Agent tool prompt): `Review the uncommitted opencode change in /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms (git diff plus docs/generic-transforms-support/run8.diff) against docs/generic-transforms-plan.md lines 208-213 and design 10.2a (docs/generic-transforms-design.md:202). Read-only. Check: claude-code and codex outputs unchanged; the opencode diff is exactly the intended move of non-always rules into capsules plus an index; whether the capsule should carry an Applies-to line; the open question whether claude-code and opencode rule entries should keep different shapes (answer explicitly, default keep); tests synthetic only; no harness or kind literals in src/; docs accurate. Report findings with path:line, at most 20 lines, each marked blocking or advisory.`

### Phase 9: documentation and CHANGELOG sweep (plan lines 215-217)
Agent type: documentation-maintainer (update-docs). Ownership: docs and READMEs listed in section 4 plus the new ADR; no code changes. Depends on: Phase 8 committed (document opencode final behavior). Must precede Phase 10.
Checklist: work through section 4 item by item; check every documented key against `src/lib/harness.ts`, `src/lib/profile-loader.ts`, `src/lib/contracts.ts` and `src/contracts/*.yaml`; add the new ADR (next free number is 0023; `ls docs/adr` last file is `0022-skills-and-rules-grant-tools.md`) and its row in `docs/adr/README.md`; update ADR 0005; link the design Backlog (design:283) from `docs/ARCHITECTURE.md` or the new ADR; leave design and plan as rationale.
Tests: none. Verify by running every CLI example in the touched docs that is safe (`tools --profile <file> --check` with a temp file) and `npm run check`.
Exit: section 4 all ticked or reported as out of scope; `npm run build`, `npm run check`, `npm test` pass; commit `docs(wip): phase 9 documentation sweep`.
Brief (paste):
```
Work ONLY in /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms (cwd). No other agent writes. Read docs/generic-transforms-handoff.md section 4 (the checklist) and plan lines 215-217.
Goal: bring docs in line with the code at the current HEAD. Edit only documents and README/docstrings; no executable change.
Verify each claim against src/lib/harness.ts, profile-loader.ts, contracts.ts, src/contracts/*.yaml, and the profiles in src/harnesses/.
Add ADR 0023 (transforms model) plus docs/adr/README.md row; update ADR 0005; add the CHANGELOG [Unreleased] entries for what is missing (profile-checker, key whitelists, GRANT_TARGET_KIND, sink collision errors, tools param removal, opencode capsule index).
Do not edit docs/generic-transforms-*.md. Report any stale doc you do not fix.
Run npm run build, npm run check, npm test. Commit explicit paths only: docs(wip): phase 9 documentation sweep + blank line + Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>. Never push.
Report <=20 lines.
```

### Phase 10: integration validation (plan lines 219-221)
Agent type: validate (test/QA) agent; no source edits except fixing the design 10.3 example's copy in docs. Ownership: read-only except doc sync. Depends on: Phase 9 committed.
Checklist:
- [ ] Full gate 1-6 for both scopes; `install --bundled --all` for both profiles and both scopes; claude-code empty diff; opencode diff equals the Phase 8 reviewed diff: label `run-10`, then `diff -r -x state -x '*.manifest.txt' /tmp/adt-gt/baseline /tmp/adt-gt/run-10 | sed 's#/tmp/adt-gt/baseline#/tmp/adt-gt/run-8-before#; s#/tmp/adt-gt/run-10#/tmp/adt-gt/run-8-after#' | diff - docs/generic-transforms-support/run8.diff` must print nothing (claude-code and codex identical to baseline; `run-8-before` equals baseline because Phase 7 changed no output).
- [ ] Write design 10.3 example (design:205) to a temp file outside the repo; run `node dist/src/cli.js tools --profile <file> --check`; fix the example to what the loader accepts (`index:` and `!= 'always'` are the Phase 8 shape; the design uses an invalid sink name `opencodeConfig` at design:80,171,173, which docs/harness-transforms.md:262 already notes). The design doc is read-only: put the corrected example in `docs/harness-transforms.md`, not in the design.
- [ ] Codex smoke: loads and fails on path-scoped rules with "Profile cannot preserve path-scoped rules" (a full codex install fails on main anyway: codex.yaml:116 env assertion).
- [ ] Deliver the POST-CHANGE AUDIT block (Files changed, Docs updated, Tests updated, Out-of-scope staleness, Tests run).
Exit: all green; audit delivered; `git status` shows only the untracked docs/generic-transforms-*.md. Then the coordinator performs section 5a (ask the user; no push without approval).
Brief (paste):
```
Work ONLY in /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms (cwd). Read docs/generic-transforms-handoff.md sections 1, 2 and "Phase 10"; plan lines 219-221 and 259-266.
Goal: final validation. Run the full gate (handoff section 2) for project and global scope; confirm claude-code zero diff and opencode diff equal to docs/generic-transforms-support/run8.diff using the exact command in the handoff Phase 10 checklist (label run-10, never baseline).
Write the design 10.3 example (docs/generic-transforms-design.md:205) to a temp file outside the repo, run tools --profile <file> --check, report what the loader rejects, and put the corrected example in docs/harness-transforms.md. Do not edit design or plan files.
Run the codex smoke check. Do not commit unless a doc fix was made (then docs(wip): phase 10 example fix, explicit paths).
Report <=20 lines ending with the POST-CHANGE AUDIT block.
```

## 4. Phase 9 documentation checklist (greps run 2026-12-02 at 7597a3e; re-grep before editing, line numbers shift)

Stale `HarnessDefinition` (the type no longer exists in `src/`; the profile classes are `HarnessFile` in `src/models/harness-file.ts:7` and `Harness` in `src/models/harness.ts:14`):
- [ ] docs/ARCHITECTURE.md:48 (also lists `FileTransform`; fix the shared-types row); :83 (`embedContract` wording: now a per-entry `contract: embed`/adapter concept; check against `src/lib/render.ts`).
- [ ] docs/client-compatibility.md:4 (`HarnessDefinition`), :64-67 (`embedContract` wording), ~:315 (check the full section).
- [ ] docs/definition-field-coverage.md:49 (`HarnessDefinition` in `src/types.ts`), :57-58 (`transforms.skill/rule/agent/command` plus top-level `bundle`/`mcp` are now codex-only; v2 has all six under `transforms`), :61, :75 (`embedContract`).
- [ ] docs/definitions.md:63-74 (`resourcePath` example), :307 (`HarnessDefinition`), :313 (`embedContract`).
- [ ] docs/harness-transforms.md:213 (codex-only `mcp.actions`: OK, keep), :216 (`HarnessDefinition`), :230-240 (`companions`, `embedContract`: legacy v1 keys; say so), :262 (sink name note: keep), :313 (companions wording).
- [ ] src/harnesses/README.md:13 (`transforms.<agent|skill|rule|command>` is the v1 layout; v2 lists all six), :15, :22 (`bundle`/`mcp` top-level: v1 only).
- [ ] src/contracts/README.md:9, :11 (`embedContract`, `grants` references in `common.yaml`).
- [ ] src/README.md:11 (`resourcePath`), :78 (`embedContract` default).
- [ ] docs/migration-hooks-removal.md:36 (historical row; out of scope unless it contradicts the profile format).
Missing (grep found no mention anywhere in the doc set): `GRANT_TARGET_KIND`, `CapabilityCarrier` (`src/lib/capabilities.ts:30,33`), `profile-checker.ts` (not in src/lib/README.md or ARCHITECTURE), `profile-v2-install` / `profile-v2-sinks` (tests/README.md; also `binding-providers.test.ts`, `profile-check.test.ts` rows). Also confirm `src/lib/README.md` lists `transform-parser.ts`, `extensions.ts`, `profile-merge.ts`, `profile-checker.ts`, `coverage-derivation.ts`, `path-registry.ts`, `sinks.ts` (grep: `profile-checker` and `transform-parser` are absent from src/lib/README.md).
- [ ] CHANGELOG.md (`## [Unreleased]` at :8 holds only three bullets, from commit 9cfaa34: model/parser/loader/adapter (1a), renderer on the model (1b), extends/import/registration (6)). Add one bullet per missing change; locate each with `git show --stat <hash>` and read its plan §11 row (the row text is the change summary):
  - b851756 (Phase 2a): the legacy `HarnessDefinition` is retired; `loadHarness` builds the model via `parseProfile`; v1, v2 and mixed profile files load.
  - dc640e4, 53b0163, 006b58a (Phase 2): rule kind as a transforms entry; coverage derivation from contracts, coverage-gated fallback to the default entry with a note, `index:` capsule index, `unsupported:` variants (`tools --check` fails on an unhandled abstract-base value, lists fallbacks as `info`).
  - 3c3263c (Phase 3): skill, command, agent as transforms entries; the tool binding is chosen by the profile (`bindings: { TOOLS: { provider: effectiveTools } }`); `CapabilityCarrier` in `src/lib/capabilities.ts`.
  - 1319ab3 (Phase 4A): mcp and bundle as transforms entries (abstract mcp base, sse `unsupported` variants).
  - 70eb988 (Phase 4B): claude-code and opencode are `schemaVersion: 2` (`dir:`, named `sinks:` `mcp-config` and `opencode-config`).
  - 461b163 (Phase 3-4 fixes): grant scoping by kind (`GRANT_TARGET_KIND`, replaced in Phase 7 by the `grantTarget` contract marker), sink collision errors ("Harness sink collision", "Harness config collision"), `tools` parameter removed from `reference`/`forItem`.
  - 7597a3e (Phase 5): `src/lib/profile-checker.ts` messages (`<file>: <field path>: <problem>; <fix>`), contract-derived key whitelists (`harnessKeys()` in `src/lib/contracts.ts`); `tools --profile` on schemaVersion 2 supports only `--check`.
  - Phase 7 (grantTarget marker, kind-literal guard, v1 deprecation line) and Phase 8 (opencode capsule index; user-visible change in opencode `AGENTS.md`): add after those commits exist.
- [ ] docs/cli.md:18-20 (already describes `--profile --check`; verify against Phase 5 messages), register flags (grep hit present).
- [ ] docs/ARCHITECTURE.md registry section (extensions/registration; already mentions `register-profile`; verify), docs/harness-audit.md, docs/agent-equipment.md, scripts/README.md, docs/adr/0005-declarative-profile-language.md, new ADR 0023, docs/adr/README.md.
- [ ] tests/README.md:14 (`fakeHarness` starts from `synthetic.yaml`: update if Phase 7 changes it), :25 (harness-agnostic row), :40 (sinks), :55 (golden).

## 5. Decisions, open question and deferred items

Final user decisions (2026-12-02), all folded into the phase checklists above:
- `GRANT_TARGET_KIND` is derived from the contracts, no allowlist (Phase 7, step 1).
- Codex stays `schemaVersion: 1` through the adapter, but v1 is DEPRECATED and will be deleted soon: deprecation items a-e in Phase 7, step 3; no `codex.yaml` change; only proven-unused code is deleted. The earlier statement "keeping all codex-used legacy keys is NOT acceptable / migrate codex to v2 now" is superseded: the migration is a BACKLOG item, not part of this work.
- Open question, the only one left, for Phase 8's reviewer: keep the claude-code and opencode `rule` entry shape differences (claude-code writes one file per rule with `paths:` frontmatter, `src/harnesses/claude-code.yaml:126-138`; opencode aggregates into `AGENTS.md` with an `append` variant, `src/harnesses/opencode.yaml:100-115`). Default: keep them unless the reviewer finds a defect. The schema shape is already one; the output layout is dictated by each harness, and whether a single output layout is possible is unverified.

Deferred (do not lose; design section 14 at design:283): `dir` to global `pathMappings` is NOT derivable (explicit mappings kept, documented); `$kind.field` references are not checked against real contract fields; legacy and variant-only entry keys remain a short list in `src/lib/contracts.ts` (no marker in `common.yaml`; Phase 7 may add one); claude-code mcp `http` and `sse` variants are identical (dedupe optional); after a `previousSections` migration the old section stays as an empty object; `tools --profile` on schemaVersion 2 supports only `--check`; opencode `index:` and the `profile-sections.ts` `append` skip are Phase 8; BACKLOG: migrate `codex.yaml` to v2, then delete `src/lib/legacy-profile-adapter.ts`, the v1 keys in `common.yaml` and the v1 test fixtures.

## 5a. Final step after Phase 10: branch and draft PR

The branch `worktree-generic-render-transforms` holds only `wip` commits and nothing is pushed. After Phase 10 is green, report to the user and ask for approval before any push. Only with the user's explicit approval: `git push -u origin worktree-generic-render-transforms`, then `gh pr create --draft --base main` with a Conventional Commit title (for example `refactor(render): generic profile transforms`) and a body that summarizes the phases, the Phase 8 opencode diff, the codex v1 deprecation, and ends with the line `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. Never mark the PR ready, never merge, never force-push, never include `docs/generic-transforms-*.md` (they stay untracked; check `git status --short` first). Commits stay as the `wip` commits (decision: no squash, no history rewrite; the user may squash on merge). Remote and base verified 2026-12-02: `git remote -v` shows only `origin` (`git@github.com:justinfischman/ai-dev-tooling.git`), `git branch -a` shows local `main` and `remotes/origin/main` (`origin/HEAD -> origin/main`); re-run both before pushing. Push over SSH needs the user's credentials; if the push fails, stop and report.

## 6. Updating the plan §11 table

Edit ONLY the §11 section of `docs/generic-transforms-plan.md` (heading at line 267; table rows at about lines 275-285; the handoff pointer line is at 269). The rest of the plan is read-only. After each phase: change that row's Status to `Done, committed <hash>` with evidence (test count, gate result, open items), keep the format `| Phase | Status | Evidence |`; replace the final row `| 7, 8, 9, 10 | Not started | ... |` by one row per finished phase, keeping the unfinished ones grouped. Update the "last updated" date in the heading. Use `Edit` on the smallest unique string. Never commit the plan.

## Appendix: worked example, one rule start to finish

Input, `bundled/rules/cite-evidence/RULE.yaml` (relative to the repo root): `schemaVersion: 1`, `kind: rule`, `name: cite-evidence`, `description: Support technical claims with inspectable source evidence.`, `version: 1.0.0`, `activation: { mode: always }`, `keywords: [evidence, accuracy]`, `instructions:` one paragraph beginning "Cite an inspected file or authoritative document...". Activation mode is the only field the `rule` entries branch on: `always`, `paths` (adds `activation.paths`, for example `bundled/rules/rule-async-for-io-operations/RULE.yaml:6-9` with `**/*.{py,pyi,ts,tsx,mts,cts,js,jsx,mjs,cjs}`) and `on-demand` (`bundled/rules/agent-collaboration/RULE.yaml:8-9`).

Profile entries, verified at 7597a3e. `src/harnesses/claude-code.yaml:126-138`:
```
  rule:
    resources:
      path: "{dir}/rule-resources/{name}"
    path: "{dir}/rules/{name}.md"
    entrypoint: true
    fields:
      paths: $rule.activation.paths
    variants:
      on-demand:
        when: $rule.activation.mode == 'on-demand'
        path: "{dir}/rule-capsules/{name}/RULE.md"
        fields: {}
```
(the file also has one comment line after `rule:`). `src/harnesses/opencode.yaml:100-115`:
```
  rule:
    resources:
      path: "{dir}/rules/{name}"
    path: AGENTS.md
    sink: aggregate
    entrypoint: true
    append:
      - when: $rule.activation.mode == 'paths'
        text: { $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }
    variants:
      on-demand:
        when: $rule.activation.mode == 'on-demand'
        sink: file
        path: "{dir}/rule-capsules/{name}/RULE.md"
```
(two comment lines omitted). `{dir}` is `.claude` or `.opencode`.

Output, produced and checked on 2026-12-02 after `npm run build` at HEAD 7597a3e with `node dist/src/cli.js install --bundled rule:cite-evidence rule:rule-async-for-io-operations rule:agent-collaboration --harness <h> --scope project --target /tmp/wex-<h>` (the install also pulled in the dependency `rule:skill-execution`, an on-demand rule):

| Activation mode | claude-code (`.claude/`) | opencode (`.opencode/` and `AGENTS.md`) |
|---|---|---|
| always (`cite-evidence`) | `.claude/rules/cite-evidence.md`, body text only, no frontmatter | a `## cite-evidence` section inside the managed block of `AGENTS.md` (`<!--adt-->` separated, block markers `<!-- ai-dev-tooling:begin/end -->`) |
| paths (`rule-async-for-io-operations`) | `.claude/rules/rule-async-for-io-operations.md` with frontmatter `paths:` listing the glob, then `# Async For Io Operations` and the text | a section in `AGENTS.md` with the text followed by the line `Applies to: **/*.{py,pyi,ts,tsx,mts,cts,js,jsx,mjs,cjs}` (opencode has no native path scoping) |
| on-demand (`agent-collaboration`) | `.claude/rule-capsules/agent-collaboration/RULE.md` (not loaded automatically); `.claude/rule-resources/agent-collaboration/references/*` | `.opencode/rule-capsules/agent-collaboration/RULE.md`; resources in `.opencode/rules/agent-collaboration/references/*`; NOT listed in `AGENTS.md` today (Phase 8 adds the index line) |

Every rule also gets a canonical copy `.claude/definitions/rule/<name>.yaml` or `.opencode/definitions/rule/<name>.yaml`, and state in `.ai-dev-tooling/state/<harness>.yaml`. Phase 8 changes only the opencode column: the variant `when` becomes `$rule.activation.mode != 'always'` with `index: AGENTS.md`, so paths rules move out of `AGENTS.md` into capsules and `AGENTS.md` gains an index section; the always row stays. The claude-code column must not change.
