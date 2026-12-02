# Generic render transforms: implementation and orchestration plan

**STATUS: COMPLETE, NOT OPEN (2026-12-02).** All phases done; see section 11 and docs/generic-transforms-handoff.md STATUS. Branch history was reorganized into 8 commits (tip a519a73); shas in the section 11 table refer to the pre-reorganization history (backup branch `backup-pre-squash-generic-transforms`). No push or PR was made.

**This plan is read-only during execution.** Do not edit it to record progress or change scope; report to the coordinator, who decides. Design and decisions: docs/generic-transforms-design.md (decisions 1-36 there are binding; concrete/abstract wording is its section 12.1; deferred work is its section 14 "Backlog"). Code references are to commit d7750a2 and were checked against it; anything marked UNVERIFIED was not.

## 1. Objective and non-goals

Objective: remove per-kind code from the renderer and profile loader so that agent, skill, rule, command, mcp and bundle are declared the same way in a harness profile (`transforms` map keyed by kind, each with a base and optional named `variants`). The claude-code and opencode profiles are migrated to the new schema; claude-code output is byte-identical, opencode output is diffed and reviewed (decision 32). New profiles become easy to write (`dir`, `sinks:`, `extends:`, `import:`, derived coverage, clear validation messages). Afterwards a deliberate phase enables the capsule index and `!= 'always'` in opencode (Phase 8).

Non-goals and hard limits:
- codex.yaml is out of scope and is not rewritten. It stays `schemaVersion: 1`; the adapter lowers it (decision 33). Gate: smoke check only (loads; still fails on path-scoped rules with "Profile cannot preserve path-scoped rules"); no baseline diff. Extending an old-schema profile is not allowed in v1 (decision 30).
- Never touch `~/.config/opencode`, `~/.agents`, `~/.claude` or any real home. Never run `install` or `connect` against a real home; use temp roots only and a fake `HOME`.
- No publishing, no running MCP services, no client configuration changes (AGENTS.md).
- Do not merge or reuse the uncommitted work on branch feature/opencode-paths-on-demand in the main checkout (superseded, decision 26).
- Deferred items are in design section 14 (BACKLOG): contract neutral render shape (so profiles state `encoding`/`content` explicitly now), base-component contract refactor, `tools --init-profile`, codex migration, dynamic coverage values. Do not implement them.
- Commits: only the local WIP commits of section 5; never pushed; never symlinks, secrets or scratch markdown; the two docs/generic-transforms-*.md files stay untracked unless the user decides otherwise (always `git add` explicit paths, never `-A`).

## 2. Repository rules (from /Users/justinfischman/Documents/projects/ai-dev-tooling/AGENTS.md)

- Harness-agnostic `src/`: no harness names or harness-specific logic in `src/`. Harness knowledge lives only in `src/harnesses/*.yaml`. tests/harness-agnostic.test.ts enforces harness NAMES only today (checked at d7750a2); the kind-literal test is created in Phase 7.
- One canonical definition per item kind; typed in `src/definitions/`, specified by `src/contracts/`. Native files are generated outputs.
- Strict TypeScript: no `any`, no `@ts-ignore`, no untyped JavaScript. Fix code rather than weakening a contract or constraint; never relax a type to `dict`/`type`.
- Tests cover generic code and contracts with the fake profile `tests/fixtures/profiles/synthetic.yaml` (and the new v2 sibling) or inline data, never a real harness profile. Tests use temporary roots. Validating a real profile is a CLI check (`tools --harness <name> --check`, `npm run check`).
- Docs stay current in the same change: `docs/`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, directory READMEs. Docs land per phase for the behavior that phase changes; Phase 9 is the full sweep. All phases are one branch and one change.
- Before finishing any phase: `npm run build`, `npm run check` (package.json:15: `tsc --noEmit`, `check-package.js`, `generate-tools.js --check`, `generate-tool-names.js --check`) and `npm test` (package.json:16: build then `node --test dist/tests/*.test.js`). Run builds one at a time: build writes `dist/`, so two agents building in parallel clash.
- Contract changes (src/contracts/*.yaml) may change generated artifacts: after editing one run `npm run build` and `npm run check`; if a `--check` step reports drift run `npm run generate:tools` / `npm run generate:tool-names` and report the diff. scripts/build-assets.ts:35-39 copies src/contracts/*.yaml into dist (verified); generate-tools.ts and generate-tool-names.ts do not name src/contracts in their own source (grep); a transitive dependency through src/lib is UNVERIFIED.
- Keep source files near 300 lines, split by responsibility; no `_helpers` or `_utils` modules. Design as collaborating objects.
- Global rules also apply: pilot before broad application; stop and report when quality degrades; post-change audit block (section 8).

## 3. Glossary

- **Contract**: schema for one item kind in `src/contracts/<kind>.yaml`. Shared `$defs` are in `src/contracts/common.yaml`.
- **Profile**: a harness YAML in `src/harnesses/`. Loaded by `src/lib/harness.ts`, modeled by `src/models/harness.ts` and `src/models/harness-file.ts`.
- **Kind**: agent, skill, rule, command, mcp, bundle (the registered kind contracts).
- **Base / concrete / abstract / variant / output / sink**: design sections 3, 10.1, 12.1 and decision 34. Concrete = the entry's own `path` or `fields` (a sink's `path` alone does not count). Variant: ordered map `<name>: {when, ...overrides}`, first match wins; names must not look like integers.
- **Internal model**: the one typed in-memory form (4a) both loaders produce and the renderer reads.
- **Adapter**: lowers old-shaped entries, the old top-level `mcp:`/`bundle:` blocks and codex `supportedActivations` into the internal model (design section 6, decision 33).
- **Registered extension**: a profile, preset or kind contract known by id: shipped in the package (auto), a `--profile <file>` and its sibling `presets/` (auto), presets next to a registered profile (auto), or added with `--register-profile|--register-preset|--register-kind <file>` (decision 30).
- **extends / import / $remove**: decisions 18, 20, 30. Maps merge by key, lists replace, `$remove: true` only on map keys; nothing to remove is an error; `null` is never a removal.
- **Capsule index, fallback note, binding provider, coverage**: decisions 27, 22, 5, 29.

## 4. What exists today (path:line at d7750a2) and what changes

| Area | Today | Proposed |
|---|---|---|
| Kind branching in render | src/lib/render.ts:17-31 (`entryTarget`, `resourceTarget`), :50 (entrypoint exclusion mcp/bundle), :97 (`effectiveTools` agents only), :118-128 (bundle/mcp early exits), :134-135 ("Applies to"), :139-146 (contract embed, related, `supportedActivations` error), :146 (aggregate unless on-demand rule), :152-157 (agent tool notes), :168-171 (aggregate flush, config push) | Renderer loops over internal-model entries; no kind literals |
| Capabilities | src/lib/capabilities.ts:41 (`grantsOf` only for skill and rule) | Reads `grants` from any definition whose contract declares it (Phase 1b) |
| Harness model | src/models/harness.ts:38 (`consumesAgentTools` regex), :59-76 (`forScope`; prefix rule :62-69) | Provider-driven bindings; generic `forScope` (Phase 1b) |
| Profile loader | src/lib/harness.ts:14 (`contentKinds`), :36 (key whitelist), :80 (`advisoryFields`), :122 (per-kind parse); src/models/harness-file.ts; src/lib/source.ts | Map-keyed parse; adapter for old layout |
| Types | src/types.ts:8 (`ContentKind`), :36-50 (`FileTransform`), :71-78 (`HarnessDefinition`, `schemaVersion: 1`) | New entry/variant/output/sink types (4a); old types stay for the adapter |
| Harness contract | src/contracts/harness.yaml:28-29 (`schemaVersion` const 1), :140-146 (`mcp.actions`, null = unsupported) | schema sites are src/contracts/harness.yaml and the transform schema in src/contracts/common.yaml:328-349 (change both); `schemaVersion` enum 1 and 2; new keys valid by rules in section 5 |
| Tools CLI | src/cli.ts:24,150-157 `tools (--harness \| --profile) --check`: tool-name coverage only; src/lib/harness.ts:155 | `--check` also validates transforms, sinks, coverage; lists fallbacks |
| Text templating | `{name}`, `{kind}` and scalar-only `{$ref}` interpolation (docs/harness-transforms.md:34); no `$join` directive, no `{id}` variable (src/config-types.ts:5-17) | Added generically in Phase 1a (4b) |
| Note mechanism | `projection.notes` (render.ts:101 advisory, :119 bundle with `entity.id`, :154-155) | Reused; texts unchanged (design section 4) |

Old layout (claude-code, opencode, codex): `transforms.<agent|skill|rule|command>` plus top-level `mcp:` and `bundle:` (src/harnesses/README.md:13). Install scopes: `scopes.<scope>.root` and `pathMappings` (opencode.yaml:5-9; unrelated to `dir`).

### 4a. Schema table (v2 profile) and TypeScript shapes

Top-level keys:

| Key | Type | Required | Default | Validation | Example |
|---|---|---|---|---|---|
| schemaVersion | 1 or 2 | yes | none | enum in harness.yaml; 1 = old layout, per-entry detection | `2` |
| name | slug | yes | none | unique among registered profiles | `opencode` |
| dir | relative path | v2 only | none | no `..`; needed if a template uses `{dir}` | `.opencode` |
| scopes | existing shape | yes | none | unchanged | opencode.yaml:5-9 |
| canonicalPath | template | yes | none | `{dir} {kind} {name}` | `{dir}/definitions/{kind}/{name}.yaml` |
| tools, usage | existing | as today | | unchanged | |
| extends | profile id | v2 only | none | registered, target not `schemaVersion: 1`, no cycle | `opencode` |
| import | list of preset ids | v2 only | `[]` | registered; cycles rejected; presets may not use `extends` | `[shared-rules]` |
| sinks | map name -> SinkSpec | v2 only | `{}` | slug, not `file`/`aggregate`/`merge` | `cfg: {sink: merge, ...}` |
| transforms | map kind -> TransformEntry | yes | none | keys are registered kinds; all six present (after merge), else error naming kind and a suggested entry | |

Entry keys (a variant may set any except `variants`):

| Key | Type | Default | Validation |
|---|---|---|---|
| variants | map name -> `{when, ...}` | none | name not integer-like; `when` uses the existing boolean engine with `$<kind>`; warn on unreachable variants |
| resources | `{path, mappings?}` | none | allowed variables only |
| bindings | map name -> `{provider}` | none | provider registered in src |
| note | text template | none | `{id}` allowed |
| outputs | list of Output | | non-empty |
| shorthand | Output keys on the entry | | lowered to `outputs[0]`; not combined with `outputs` on the same level |

Merge of shorthand (decision 34): a variant with shorthand keys merges field by field into the base's single output (error if the base has several outputs); if either side uses explicit `outputs`, the variant's `outputs` replace the base's.

Output keys and defaults: `path` (template, none), `sink` (`file`\|`aggregate`\|`merge`\|a `sinks:` name; default `file`), `encoding` (inferred from the extension, aggregate infers `text`, src/lib/harness.ts:26-30), `content` (`body`\|`definition`\|`none`; default `body`), `fields`/`defaults` (existing directives), `append` (list `{when?, text}`; `text` is a string using the existing scalar `{$ref}` interpolation, or a `$join` directive object `{ $join: <array ref>, with: ", ", prefix?: "..." }` that renders an array to one string, for example `{ $join: $rule.activation.paths, with: ", ", prefix: "Applies to: " }`; no new `{expr}` grammar), `contract` (`omit` default \| `embed`), `entrypoint` (default false), `related` (default true for entrypoint outputs, false otherwise), `index` (aggregate file), `heading` (aggregate section heading; default none), and flat merge options `format section key alternatePaths previousSections actions`. Body assembly order (decision 35): body, then each `append` text preceded by `\n\n` (conditional only on its `when`), then the contract embed, then the related links (render.ts:134-146).

TypeScript shapes (new file under `src/models/`, every field typed, no `any`; names may change in review, shapes may not be weakened):

```ts
export type SinkKind = 'file' | 'aggregate' | 'merge';
export interface MergeOptions { format: 'json' | 'toml'; section: string; key: string; alternatePaths?: string[]; previousSections?: string[]; actions?: Record<string, string | null> }
export interface AppendSpec { when?: string; text: string }
export interface OutputSpec extends Partial<MergeOptions> { path?: string; sink?: string; encoding?: Encoding; content?: 'body' | 'definition' | 'none'; fields?: Record<string, FieldBinding>; defaults?: DataMap; append?: AppendSpec[]; contract?: 'embed' | 'omit'; entrypoint?: boolean; related?: boolean; index?: string; heading?: string }
export interface EntryBody { outputs?: OutputSpec[]; resources?: { path: string; mappings?: Record<string, string> }; bindings?: Record<string, { provider: string }>; note?: string }
export interface VariantSpec extends EntryBody { when: string }
export interface TransformEntry extends EntryBody { variants?: Record<string, VariantSpec> }   // shorthand lowered at load
export interface SinkSpec extends Partial<OutputSpec> { sink: SinkKind }                        // flat options, same keys as OutputSpec
export interface ResolvedEntry { kind: string; base: EntryBody; variants: ReadonlyMap<string, VariantSpec>; abstract: boolean; select(item: ItemView): { body: EntryBody; fallback: boolean } }
export interface ProfileModel { name: string; dir?: string; scopes: Record<InstallationScope, ScopeLayout>; sinks: ReadonlyMap<string, SinkSpec>; entries: ReadonlyMap<string, ResolvedEntry>; canonicalPath: string }
```

### 4b. New generic features (none exist in src today)

the `$join` directive (added to the directive list of src/config-types.ts with the existing directive idiom, reusing `{$ref}` interpolation) and `{id}`/`{dir}` variables (Phase 1a); `sink: <name>` resolution against `sinks:` (loader, Phase 1a; shipped profiles first use it in Phase 4, v1 files still reject top-level `sinks:`); `index:` generation (Phase 2); coverage derivation (Phase 2); registration flags and `extends`/`import` (Phase 6).

## 5. Worktree, branch, rollback, migration state

- Worktree: /Users/justinfischman/Documents/projects/ai-dev-tooling/.claude/worktrees/generic-render-transforms. Branch: worktree-generic-render-transforms, based on d7750a2. Run every command from this directory; use absolute paths. Never use bare `git stash`.
- Rollback (user approved WIP commits): at the end of each accepted phase make ONE local WIP commit on this branch: `git add <explicit paths> && git commit -m "chore(wip): phase N <summary>"` (at most 72 characters), ending with the attribution line the harness provides at commit time. Never push. To discard a failed phase: `git diff --stat` and `git status --short` to list the scope; restore tracked files with `git restore --source=HEAD -- <paths>`; list new untracked files with `git clean -n` (never `-f` blindly) and delete only the files named in the phase report (never the two docs/generic-transforms-*.md); or, for an already committed phase, `git revert <phase commit>`. Never relax a test or contract to pass.
- Migration state: the renderer reads only the internal model from the end of Phase 1b; all per-kind code is removed then, because the adapter lowers every old shape (including codex `supportedActivations` as an abstract rule base plus variants, decision 33, and agent tools as a binding). Phases 2-4 migrate profile entries only and delete old types the adapter no longer needs.
- Detection per `transforms.<kind>` entry (works inside `schemaVersion: 1` files): old-shaped iff it has an old-only key (`aggregate`, `embedContract`, `onDemandPath`, `companions`, `supportedActivations`, `resourcePath`, `resourceMappings`) or, in a v1 file, none of the new-only keys (`outputs`, `variants`, `sink`, `resources`, `bindings`, `content`, `contract`, `index`, `note`, `append`); both kinds of key in one entry is an error. Top-level `mcp:`/`bundle:` are lowered into `transforms.mcp`/`transforms.bundle` unless that entry exists (then error). Top-level `dir:`, `sinks:`, `extends:`, `import:` and `{dir}` are valid only in `schemaVersion: 2` (harness.yaml key whitelist, src/lib/harness.ts:36, gets a per-version rule), so migrated entries in a v1 file use literal paths. At the end of Phase 4 claude-code and opencode become `schemaVersion: 2`; there old-only keys and top-level `mcp:`/`bundle:` are errors naming the replacement. Old `embedContract` default true lowers to `contract: embed`; migrated claude-code entries state `contract` explicitly wherever bytes must be kept.
- Opencode paths stay FUNCTIONAL (decision 32): `AGENTS.md` and `opencode.json` remain literal install-root paths, never under `{dir}`; `pathMappings` apply after `{dir}` expansion. Do not write `{dir}/AGENTS.md` for opencode.

## 6. Baseline (regenerate; the old temp dir may vanish)

Old baseline /var/folders/f2/_v1y7rv11zj0ct478112w3yc0000gn/T/adt-baseline.nOgCRGjz5U may be gone and covered only the default scope with `--home` (UNVERIFIED whether it covered global). Regenerate on an unmodified d7750a2 build. Scratch (outside the repo): script `/tmp/adt-gt/baseline.sh`, baseline `/tmp/adt-gt/baseline/`, later runs `/tmp/adt-gt/run-<phase>/`; if /tmp is not writable under the sandbox (UNVERIFIED) use `mktemp -d` and record the path.

CLI facts (d7750a2): default scope project (src/cli.ts:125); `install` rejects `--home` with `--scope`/`--target` (cli.ts:127; skipped for `connect`); `connect` needs `--target` or `--scope` (cli.ts:199); direct installs resolve the root via `installationRoot(scope, target)` (cli.ts:128); the artifact home defaults to `$HOME/.local/share/ai-dev-tooling/<harness>` and connect may read it (UNVERIFIED), so use a fake `HOME`. For each harness `<h>` in `claude-code opencode`, `O` = output dir:

```
npm run build
# (a) default scope into an artifact home (the original baseline)
node dist/src/cli.js install --bundled --all --harness <h> --home $O/<h>/home
node dist/src/cli.js connect --home $O/<h>/home --target $O/<h>/target --harness <h>
# (b) direct scopes with a throwaway HOME
for sc in project global; do
  HOME=$O/<h>/fakehome node dist/src/cli.js install --bundled --all --harness <h> --scope $sc --target $O/<h>/$sc
  HOME=$O/<h>/fakehome node dist/src/cli.js connect --scope $sc --target $O/<h>/$sc --harness <h>
done
# every command: capture stdout, stderr and exit code to $O/<h>/<step>.out/.err/.code
(cd $O/<h> && find . -type f | LC_ALL=C sort | xargs shasum -a 256) > $O/<h>.manifest.txt
```

Phase 0 verifies and records the working commands in the script: (b) accepts those flags; whether connect after a direct install needs `--home`; nothing written outside `$O` (check the fake and real home); global and project differ as expected (global `pathMappings`, for example `.mcp.json` to `.claude.json`); manifests contain on-demand capsules (expect `rule-capsules/agent-collaboration` and `skill-execution`); the AGENTS.md size for opencode is recorded (needed in Phase 8); notes appear in stdout or in files (UNVERIFIED), and the saved stdout is part of the baseline either way. The error-string baseline is the codex smoke check below plus one opencode install of an `sse` mcp selection (expected to fail as today: render.ts:122).

Verification routine (every gate): build, run the same script into a fresh `/tmp/adt-gt/run-<phase>/`, `diff` manifests AND the saved stdout/stderr/exit-code files against the baseline. Claude-code: diff must be empty (hard gate). Opencode: save the diff; every difference is listed in the phase report with a justification and approved by the coordinator; it does not fail the gate by itself. Codex: smoke check only.

Path normalization (stdout and stderr contain absolute paths, cli.ts:120-130): use one scratch layout `/tmp/adt-gt/<label>/` (label `baseline`, `run-<phase>`), and before diffing apply `sed -E 's#/tmp/adt-gt/[^/]*#<RUN>#g'` to every saved .out/.err file on both sides. Phase 0's "diff must be empty" is evaluated after this normalization.

Baseline (b) fallback: after a direct install, `connect` reads the artifact home (cli.ts:123-130), so step (b)'s connect may be a no-op or fail. Fallback form: artifact install `install --bundled --all --harness <h> --home <H>` then `connect --home <H> --target <T> --harness <h>` (T per scope). Phase 0 verifies which form works and records it; the other form is dropped.

Codex smoke check (gate for codex; codex is lowered by the adapter, decision 33). Capture on d7750a2 and rerun at every gate, with a temp home `<H>` and target `<T>` under `/tmp/adt-gt/<label>/codex/`:
1. Success selection (worked on d7750a2; 24 output files): `node dist/src/cli.js install --bundled bundle:evidence-kit mcp:context7 mcp:codebase-memory-mcp mcp:playwright 'rule:rule-never-*' --harness codex --home <H>`, then `node dist/src/cli.js connect --home <H> --target <T> --harness codex`; expect exit 0 for both and a file manifest identical to the one captured on d7750a2.
2. Failure selection: `node dist/src/cli.js install --bundled rule:rule-docstring-requirements --harness codex --home <H>` (bundled/rules/rule-docstring-requirements/RULE.yaml has `mode: paths`, found with `grep -rl "mode: paths" bundled`); expect exit 1 and the text "Profile cannot preserve path-scoped rules" (observed at d7750a2; render.ts:145).
A full `install --bundled --all --harness codex` fails on main (codex.yaml:116 env assertion for the github and obsidian MCPs) and is NOT a gate.

## 7. Phases

Gate rule: a phase starts only when the previous phase's exit criteria hold and the coordinator confirms. Each phase ends with the verification routine, `npm run build`, `npm run check`, `npm test`, the post-change audit block and one WIP commit (section 5).

### Phase 0: baseline proof
- Entry: clean tree at d7750a2 (only the two untracked docs).
- Work: write `/tmp/adt-gt/baseline.sh` (section 6); generate manifests and saved outputs; regenerate and diff (must be empty, proving no timestamp or temp-path leakage); record coverage facts; run build/check/test.
- Exit: zero diff on an untouched tree; facts of section 6 reported. Files: none in the repo. No commit.

### Phase 1a: model, adapter, loader (gate: model)
- Entry: Phase 0 exit.
- Work: types of 4a; internal model objects (`ResolvedEntry.select`, `PathTemplate.expand/mapped` reproducing the longest-prefix rule, models/harness.ts:62-69); loader for new-shape entries; adapter for old shapes per section 5 (src/lib/harness.ts:14,36,122, models/harness-file.ts, source.ts, models/harness.ts:38), including codex `supportedActivations` lowering (decision 33) and agent `TOOLS` as a binding; `src/contracts/harness.yaml` accepts `schemaVersion` 1 and 2 and the new keys by the per-version rules (keep `mcp.actions` null at :142-146); ordered variant map (reject integer-like names); the `$join` directive and `{id}`/`{dir}` variables (4b); the loader resolves `sink: <name>` against `sinks:` so `synthetic-v2.yaml` can carry an mcp merge output (v1 files still reject top-level `sinks:`). New files (named so the Phase 1b grep is checkable): `src/models/transform-model.ts` (4a shapes, `ResolvedEntry`), `src/models/path-template.ts`, `src/lib/legacy-profile-adapter.ts` (the only new file allowed to contain kind literals and old key names), `src/lib/binding-providers.ts`, `src/lib/sinks.ts` (Phase 1b), each under about 300 lines. No renderer change.
- Fixtures and consumers: keep tests/fixtures/profiles/synthetic.yaml unchanged; add `tests/fixtures/profiles/synthetic-v2.yaml` (all six kinds). Consumers of the old shape to re-check (UNVERIFIED completeness; confirm with `grep -rlE "synthetic\.yaml|profile-variants|HarnessDefinition|onDemandPath|embedContract|supportedActivations" tests scripts src`): tests/fixtures/profile-variants.ts, tests/fixtures/cli.ts, tests/helpers.ts, scopes, config-file, installation, skill-directory, definition-preservation, contracts, bundle-migration, package, tool-names, multi-harness, golden, harness-agnostic, fake-profile-boundary, generic-core-neutrality, merge-contract (tests); scripts/profile-check-runner.ts, profile-install-check.ts, profile-checks/; src/contracts/common.yaml.
- Tests: adapter lowers the OLD-layout `tests/fixtures/profiles/synthetic.yaml` and inline old-shaped data (never the real claude-code, opencode or codex profiles, per AGENTS.md and tests/fake-profile-boundary) into the same model as `synthetic-v2.yaml`; real profiles are exercised only by the CLI gates of section 6; detection cases (old-only key, new-only key, both = error, top-level mcp/bundle lowered, both present = error, `dir:`/`sinks:` in a v1 file rejected); codex lowering yields abstract base plus variants; integer-like names rejected; `$join` on an array and on an empty array, `{$ref}` scalar interpolation unchanged, `{id}`, `{dir}`, `sink: <name>` resolution and unknown sink name error.
- Exit (checkable): the verification routine passes (claude-code empty diff, opencode diff reviewed, codex smoke); `npm run build/check/test` green; the model/loader files exist and the renderer is untouched (`git diff --stat src/lib/render.ts` empty).
- Docs: src/harnesses/README.md, src/contracts/README.md. Review: code-reviewer. Then WIP commit.

### Phase 1b: renderer on the model (gate: renderer)
- Entry: Phase 1a committed.
- Work: extract `PathRegistry` (render.ts:46-81), Sink objects (`FileSink`, `AggregateSink`, `MergeSink`), binding providers (`effectiveTools`); rewrite render.ts to read only the internal model, honoring the body order of decision 35 and the note texts unchanged (render.ts:101,119,154-155); make `forScope` generic (it maps every template; no enumeration of onDemandPath, companions, mcp.path, bundle.resourcePath), so the global-scope identity gate passes; make `grantsOf` (capabilities.ts:41) read `grants` from any definition whose contract declares it instead of testing skill/rule; remove `consumesAgentTools`, `supportedActivations` handling and every per-kind branch of section 4 (the adapter now carries them). Profile files unchanged.
- Tests: unit tests per object with inline data; collision and overlap error strings unchanged; `grantsOf` for a synthetic kind with grants; note texts unchanged for advisory, bundle and unmapped-tool notes.
- Exit (checkable): `grep -nE "'(agent|skill|rule|command|mcp|bundle)'|\.kind ===" src/lib/render.ts src/models/harness.ts src/lib/capabilities.ts` returns no match (the grep covers only those three files; the new files of Phase 1a are outside it, but only `src/lib/legacy-profile-adapter.ts` may contain kind literals; `contentKinds` at src/lib/harness.ts:14 stays until Phase 4 and is outside the grep); verification routine passes for both scopes (claude-code empty diff incl. stdout/errors, opencode diff reviewed, codex smoke); build/check/test green.
- Docs: docs/ARCHITECTURE.md renderer section as touched. Review: code-reviewer and architecture-reviewer. Then WIP commit.

### Phase 2: PILOT, rule kind in both profiles
- Why: rule exercises variant, aggregate sink, append, related links, entrypoint, coverage and a contract change. Apply to this one kind, review the method, fix the method, then lock the steps.
- Work: migrate rule in claude-code and opencode inside their v1 files with LITERAL paths. opencode: base aggregate `AGENTS.md` (literal), `append` for paths, variant `on-demand` with `when: $rule.activation.mode == 'on-demand'`, NO `index:`. claude-code: default `.claude/rules/{name}.md` with `paths: $rule.activation.paths`, on-demand variant to `.claude/rule-capsules/{name}/RULE.md` with `fields: {}`. Implement coverage: `coverage` annotation in src/contracts/rule.yaml and mcp.yaml per decision 29, generic derivation, and make the contract schema accept the property: the schema sites are the kind contracts under src/contracts/ (rule.yaml, mcp.yaml) and the shared transform schema in src/contracts/common.yaml:328-349 (src/lib/contracts.ts:95-108 is item-DATA validation, `validateContractData`, not the schema loader; the first Phase 2 task is to find where contract YAML itself is loaded or meta-validated (UNVERIFIED) and prove the extra `coverage` property passes there); check `const` per `oneOf` branch and mixed `const`/`enum`; run `npm run build` and `npm run check`, report generated-artifact drift. Implement the fallback note and abstract-base errors (decisions 22-24; codex error text preserved via lowering). Implement `index:` generation (design 10.2a) and test it with `synthetic-v2.yaml` only.
- Tests: first matching variant wins; same-named merge; concrete-base fallback adds a note and `--check` lists it; abstract base errors with kind, value, suggested variant; aggregate section plus append; index lines in format A (synthetic only); contract embed vs omit; coverage derivation (const, enum, opt out, inline values); loader accepts the annotation.
- Byte-identity corner cases to check first: on-demand capsule `fields: {}` equals today's omitted `paths`; aggregate outputs infer `text`.
- Review: code-reviewer and architecture-reviewer independently; the coordinator approves the method before Phase 3.
- Exit: verification routine passes (opencode AGENTS.md diff expected empty), review accepted. Docs: docs/harness-transforms.md rule section, docs/definitions.md coverage note.

### Phase 3: skill, command, agent
- Work: migrate in both profiles (v1 files, literal paths); agent `bindings: { TOOLS: { provider: effectiveTools } }`; claude-code agent keeps `tools: {$from: $agent.TOOLS[].native.allow[], $unique: true}`; opencode agent keeps `defaults: {mode: subagent}` and `permissions`; do not delete old types yet (deletion is Phase 7; the adapter stays for codex).
- Tests: provider selected by profile; unmapped-tool note order unchanged; skill `metadata.opencode/autoinvoke` mapping via synthetic data.
- Exit: verification routine passes. Docs: docs/agent-equipment.md, docs/harness-transforms.md.

### Phase 4: mcp and bundle; profiles to schemaVersion 2
- Work: mcp one entry with a named merge `sink` and variants per transport. claude-code: base ABSTRACT (no path, no fields) with stdio, http and sse variants into `.mcp.json` section `mcpServers`, env actions `${<arg>}` (state verified against claude-code.yaml before migrating; if today it accepts any other value, report). opencode: base abstract with stdio and http variants into literal `opencode.json` section `mcp.servers`, `previousSections: [mcp]`, `alternatePaths`, actions `{env:<arg>}`; `sse` errors (decision 23). Legacy error text such as render.ts:122 "Profile cannot represent SSE transport" is kept through Phase 3 (lowered entries preserve it, as codex does); Phase 4 changes it deliberately to the abstract-base text and the diff is reviewed. Sinks carry flat options (decision 34). Bundle: ordinary entry, `content: definition`, `note`, bundle not an entrypoint. Remove old top-level handling for v2 (models/harness.ts:71-76), `contentKinds`, `ContentKind` except what the adapter needs. Bump claude-code and opencode to `schemaVersion: 2` using `dir:`/`sinks:`; keep opencode `AGENTS.md`/`opencode.json` literal and apply `pathMappings` after `{dir}` expansion; codex untouched.
- Risk: merge ordering and `previousSections` are the likeliest byte-diff; diff `.mcp.json` and `opencode.json` first.
- Tests: merge sink keyed ordering, alternatePaths, previousSections, env actions; bundle note; abstract mcp error for an unhandled transport; v2 rejects old-only keys; `dir` expansion followed by `pathMappings` (project and global).
- Exit: verification routine passes (both scopes). Docs: docs/client-compatibility.md, docs/harness-audit.md mcp parts.
- Review: code-reviewer and architecture-reviewer.

### Phase 5: validation messages and dir investigation
- Work: `forScope` is already generic (Phase 1b); this phase only adds (a) `tools --check` validation of transforms, sinks, bindings, variables, shadowed variants, coverage, and information lines for fallbacks (messages: design 10.4); parse and key whitelist derived from the harness contract, advisory scan reading entry `fields` only; (b) the investigation of deriving global `pathMappings` from `dir` (decision 31, UNVERIFIED): report whether possible; if not, keep explicit mappings and document it, else record in BACKLOG.
- Tests: messages name the profile file, field path and fix; scope mappings unchanged.
- Exit: verification routine passes. Docs: docs/cli.md messages.

### Phase 6: extensions (additive: extends, import, registration, $remove)
- Entry: Phase 5 committed. Neither shipped profile uses these features, so this phase is additive and cannot change shipped output.
- Work: `extends:` and `import:` over registered extensions with the flags `--register-profile`, `--register-preset`, `--register-kind` (src/cli.ts, docs/cli.md) and the registration rules of decision 30; `$remove` on map keys consumed by the merge before `deriveFields` sees it; coverage re-checked after the merge; cycle rejection; error messages naming how to register.
- Tests: extends merge (maps by key, lists replace); `$remove` on kind, variant, key, inherited native field, error when nothing to remove; `null` not a removal; unknown id error; extending a `schemaVersion: 1` profile rejected; preset using `extends:` rejected; cycle rejected; auto-registration of sibling presets; profiles without these keys unaffected.
- Exit: verification routine passes (unchanged output); build/check/test. Docs: docs/harness-transforms.md, docs/cli.md.

### Phase 7: agnostic and generic tests, fixture cleanup
- Work: CREATE the kind-literal test in tests/harness-agnostic.test.ts (today it checks harness names only): fail on kind literals (`'rule'`, `'mcp'`, `'bundle'`, `'agent'`, ...) and `.kind ===` in src/lib/render.ts, src/models/harness.ts and src/lib/capabilities.ts (adapter files excluded). Delete adapter-only types that no profile still needs after Phase 4: `FileTransform.aggregate`, `embedContract`, `onDemandPath`, `companions`, `CompanionTransform`, the `HarnessDefinition.bundle`/`mcp` blocks and the matching keys of the transform schema (common.yaml:328-349) that codex does not use; KEEP `supportedActivations`, `resourcePath`, `resourceMappings` and any key codex.yaml still uses (check codex.yaml:84-96 and its `mcp`/`bundle` blocks; UNVERIFIED which remain). Move shared tests onto `synthetic-v2.yaml`; keep the old `synthetic.yaml` or inline data only for adapter tests, and remove it once only the adapter used it; update tests/golden/synthetic.json only if output changes and explain why. Tests never name a real harness profile.
- Exit: tests pass; the new test fails when a kind literal is reintroduced (prove by a temporary local edit, then revert).

### Phase 8: opencode capsule index and `!= 'always'` (deliberate, reviewed change)
- This phase deliberately changes opencode output; it is not a refactor side effect (decision 32). It is the original goal of the whole effort.
- Entry: Phase 7 committed; Phase 0 recorded the opencode AGENTS.md size.
- Work: in src/harnesses/opencode.yaml set the rule variant to `when: $rule.activation.mode != 'always'` and declare `index: AGENTS.md`; keep `AGENTS.md` literal. Render `--bundled --all` (both scopes) before and after into `/tmp/adt-gt/run-8/`; measure AGENTS.md bytes and line counts before and after and the size of the generated `## on-demand-rules` section (design estimate ~3 KB for 19 rules, unmeasured); list which rules move from AGENTS.md to capsules (17 `paths` rules expected, UNVERIFIED); confirm the "Applies to" globs appear in index lines; record the reviewed diff in the report. claude-code is untouched by this phase (still zero-diff).
- Tests: synthetic coverage of `!= 'always'` plus index; no real-profile tests.
- Exit: reviewed diff approved by the coordinator and the user; size numbers reported; build/check/test green. Docs: docs/harness-transforms.md, docs/client-compatibility.md, CHANGELOG.md entry describing the change for opencode users.

### Phase 9: documentation and CHANGELOG sweep
- Files: docs/harness-transforms.md (map, variants, sinks, dir, extends, import, registration, coverage, v1 vs v2), docs/ARCHITECTURE.md, docs/definitions.md, docs/cli.md, docs/client-compatibility.md, docs/definition-field-coverage.md, docs/harness-audit.md, docs/agent-equipment.md, docs/adr/0005-declarative-profile-language.md (update) plus a new ADR for the transforms model (next free number after 0022), docs/adr/README.md, src/README.md (line refs UNVERIFIED), src/harnesses/README.md:13, src/contracts/README.md, src/lib/README.md, scripts/README.md, tests/README.md, CHANGELOG.md. The design doc's Backlog is linked from docs/ARCHITECTURE.md or the new ADR. Design and plan docs stay as rationale; design section 9 stays authoritative.
- Exit: docs match code (each documented key checked against src/lib/harness.ts and the harness contract); stale docs not fixed are reported.

### Phase 10: integration validation
- Work: both profiles, both scopes, `install --bundled --all`, verification routine (claude-code empty diff; opencode diff equals the Phase 8 reviewed diff), `npm run build`, `npm run check`, `npm test`, `tools --harness claude-code --check`, `tools --harness opencode --check`. Write the design 10.3 example to a temp file, run `tools --profile <file> --check`, fix the example (design 10.3; `index:`/`!= 'always'` are the Phase 8 shape) to what the loader accepts and sync docs. Codex smoke check: loads and still fails on path-scoped rules with the same message (a full codex install fails on main anyway: codex.yaml:116 env assertion).
- Exit: all green; post-change audit block delivered.

## 8. Orchestration

- Coordinator (change-coordinator, depth 0) has no Bash or Edit tools in this environment (UNVERIFIED for other clients): it sequences, decides and talks to the user. Verification routines, build/check/test and WIP commits are run by software-engineer or the main agent, never by the coordinator. Specialists (depth 1) must not spawn further agents; blocked ones return a neutral work request. Every brief states the remaining depth (1).
- Who runs what: software-engineer implements one phase at a time and runs the gate; test-engineer writes the phase tests in files disjoint from implementation; builds are serialized (only one `npm run build` at a time, dist/ is shared); code-reviewer and architecture-reviewer review independently after Phases 1a, 1b, 2, 4 and 8 (fresh agents); requirements-reviewer checks exit criteria before each WIP commit; documentation-maintainer does Phase 9 and per-phase doc updates and reports stale docs; code-repository-analyzer or Explore for lookups.
- Sequential gates: no phase starts before the previous gate passes and the commit exists.
- Brief template (goal, plan section, read paths, files to edit, acceptance criteria, commands, report format). A brief over 2000 characters is auto-stored by a hook: write it once to the agent-tool-cache or a scratch file and pass the id or path, never paste it twice.
  - Implementation: Goal `<phase work>`; Read plan section 7 for the phase and the cited design decisions; Edit only listed files; Accept: exit criteria and checkable greps, build/check/test green; Report at most 20 lines with `path:line` and the post-change audit block.
  - Tests: Goal; behaviors listed under the phase Tests; fixture (`synthetic-v2.yaml` or inline); no real profile names; build only when the implementer is idle.
  - Review: independent; read only the diff since the previous phase commit, the cited design sections and this plan; findings ranked with `path:line`, at most 20 lines.
  - Gate: run the verification routine (section 6) and report the claude-code diff (must be empty), the opencode diff with justifications, the codex smoke result and build/check/test status.
- Continue existing agents with SendMessage rather than cold spawns, except for reviews. Pass paths, not pasted content. Large content goes in files, written once and changed with minimal edits.
- Compact context at each phase boundary; a handoff holds the objective, decisions and reasons, constraints, files as `path:line`, verified results and open items.
- Stop and report if quality degrades (skipped rules, duplicated code, `any`, skipped tests, fixes causing new bugs).
- Post-change audit block at the end of every phase that changes code:

```
POST-CHANGE AUDIT
- Files changed: {list}
- Docs updated (in-scope): {list or "none needed"}
- Tests updated (in-scope): {list or "none needed"}
- Out-of-scope staleness detected: {list or "none"}
- Tests run: {PASSED | FAILED - details}
```

Before the audit run `git diff` on the changed files to confirm no committed work was reverted.

## 9. Risks and open pilot checks

- Const vs enum derivation: rule `activation.mode` is a `const` per `oneOf` branch and mcp `transport.type` mixes `const` and `enum`; verify against the real loader in Phase 2; the contract loader must accept `coverage` (decision 29).
- Codex lowering (decision 33) must keep the "Profile cannot preserve path-scoped rules" text; verified only by the smoke check.
- Registration flags and `$remove` are Phase 6; `$remove` must never reach `deriveFields`.
- `$join` does not exist (config-types.ts:5-17); decided: a directive, added in Phase 1a with the existing directive idiom; no `{expr}` grammar is invented.
- `when` on an absent field must evaluate false; unmapped-tool note order; merge ordering (`.mcp.json`, `opencode.json`); advisory scan scope; `grantsOf` contract-driven change (Phase 1b) is UNVERIFIED against all grant users.
- Silent fallback to a concrete base could hide a wrong rendering; the note and the `--check` line are the mitigation.
- UNVERIFIED: direct-scope baseline commands, /tmp writability, whether contracts feed generated artifacts, whether notes appear in stdout or files, whether global `pathMappings` can be derived from `dir`, completeness of the consumer list, the 17-paths-rules estimate in Phase 8.

## 10. Definition of done

- claude-code manifests, stdout, notes and error strings identical to the baseline for both scopes; opencode diffs reviewed and justified, with the Phase 8 change approved; codex smoke check passes.
- No kind literals in src/lib/render.ts, src/models/harness.ts, src/lib/capabilities.ts; the Phase 7 test enforces it.
- All six kinds under `transforms` with one shape in `schemaVersion: 2` profiles; coverage, fallback note, abstract-base errors, `extends`, `$remove`, `import`, registration flags, named `sinks:` and `index:` implemented and tested with synthetic profiles or inline data.
- `tools --profile <file> --check` reports clear, fixable messages; fallbacks listed as information.
- Docs and CHANGELOG updated (Phase 9 list); stale docs reported; `npm run build`, `npm run check`, `npm test` pass; post-change audit delivered; phase WIP commits exist locally and nothing is pushed; backlog items remain listed in design section 14.

## 11. Execution status (appended at the user's request; scope unchanged; last updated 2026-12-02, after Phase 2)

Handoff for the remaining work (Phases 7-10, verified state, briefs, Phase 9 checklist): docs/generic-transforms-handoff.md.

Branch worktree-generic-render-transforms. Baseline gate script /tmp/adt-gt/baseline.sh, baseline /tmp/adt-gt/baseline/. Parallel streams and file ownership were approved by the user; handoff files are in the job tmp dir (phase-1b-brief.md, stream-6-brief.md, file-ownership.md, verified-facts.md).

| Phase | Status | Evidence |
|---|---|---|
| 0 | Done, no commit | Zero diff baseline vs run-0; 215 tests. Findings: the section 6 direct-install `connect` form fails (use `connect --home H --scope S --target T`); the path-normalizing sed must run over generated file contents too, not only .out/.err |
| 1a | Done, committed 39abdb3 | Gate diff empty; 274 tests pass |
| 1b | Done, committed a90c57a | Exit grep empty; baseline diff empty; codex smoke passes; 284 tests. Open: binding-providers.ts agent kind checks (lines 33, 37, 44) go to Phase 3 |
| 6 | Done, committed b73c134 and 0afff52, merge d324a60 | Verified 2026-12-02: 0afff52 is an ancestor of HEAD; merged into this integration branch, NOT main; merged tree gate: build/check pass, 292 tests, baseline diff empty, codex and opencode failure messages present. Open: `tools --profile` on schemaVersion 2 supports only `--check`; the direct resolveExtensions loader test was added in Phase 2 |
| 2a | Done, committed b851756 | Legacy HarnessDefinition retired; loadHarness builds the model via parseProfile; v1, v2 and mixed files load |
| 2 | Done, committed dc640e4, 53b0163, 006b58a | Rule kind migrated (claude-code, opencode); coverage derivation, coverage-gated fallback, `index:`, unsupported variants (design decision 37). Gate diff empty; 321 tests pass; `tools --check` exits 0 for claude-code, opencode, codex; codex and opencode failure messages unchanged. Open for Phase 8: profile-sections.ts skips `append` when counting advisory notes (keeps 17 opencode notes) |
| 3 | Done, committed 3c3263c, merge 707bd4a | skill/command/agent migrated; binding-providers.ts agent checks removed (provider chosen by profile); `CapabilityCarrier` added in capabilities.ts. 325 tests |
| 4A | Done, committed 1319ab3, merge 2276e34 | mcp/bundle migrated as transforms entries (abstract mcp base with inline merge options, sse `unsupported` variants); top-level `mcp:`/`bundle:` removed from claude-code and opencode. Combined gate after merging 3 and 4A: build/check pass, 325 tests, baseline diff empty, `tools --check` exits 0 for all three |
| 4B | Done, committed 70eb988 | claude-code and opencode are schemaVersion 2 (`dir:`, named sinks `mcp-config` / `opencode-config`). Code and architecture reviews done; fixes committed 461b163 (merge-order test, grant kind scoping via `GRANT_TARGET_KIND`, sink collision errors, v2 install/scope tests, `tools` param removed from `reference`/`forItem`). Gate re-verified: 337 tests, gate-diff empty, `tools --check` 0 for all three. Deferred: adapter per-kind code (`ContentKind`, `lowerMcp`, `lowerBundle`, codex only) to Phase 7; rule-entry differences between profiles and the profile-sections `append` skip to Phase 8 |
| 5 | Done, committed 7597a3e | run-5 gate diff empty; build/check/test pass (348); three --check exit 0. dir to pathMappings: not derived (partial heuristic only; explicit mappings kept, documented). Not checked yet: `$kind.field` references against the contract. |
| 7 | Done, committed d8db517 | run-7 gate diff empty; build/check/test pass (354); three --check exit 0 (codex info gains the v1 deprecation line). grantTarget contract marker replaces GRANT_TARGET_KIND; kind-literal guard added; item 4 (fixture cleanup) deferred, synthetic.yaml still used by helpers/extensions/v1 CLI test. |
| 8 | Done, committed 71b579e | opencode rule capsule variant (`!= 'always'`) plus AGENTS.md index; user approved the diff; independent review APPROVE. run-8 diff only under opencode/; claude-code and codex identical; build/check/test pass (355); three --check exit 0. Nit: index heading still `on-demand-rules`. |
| 9 | Done (15b21be) | Docs sweep plus ADR-0023; gate run-9 clean (opencode equals run-8, claude-code and codex equal baseline), 355 tests pass |
| 10 | Done (27a4622) | Final gate run-10 (engineer) and run-10-coord (mine) clean: 355 tests pass; claude-code and codex equal baseline; opencode equals run-8-after and phase8-opencode.diff. Design 10.3 example corrected in docs/harness-transforms.md. Next: section 5a, needs user approval. |

Verified (read-only): contract loader does not meta-validate (a `coverage` annotation loads; Phase 2 must test item-data validation); global pathMappings cannot be fully derived from `dir`; bundled rules 16 always / 17 paths / 2 on-demand (Phase 8 moves 19).
Review policy: gates first; reviewers only for the Phase 2 pilot, Phase 4 and Phase 8 (plus one combined review after 1b).
Stale docs for Phase 9: CHANGELOG.md, docs/ARCHITECTURE.md (registry), docs/definitions.md, src/lib/README.md, tests/README.md.

Locked steps for Phases 3 and 4 (from the rule pilot): write the entry in the v1 file with literal paths and quoted `"{name}"` in flow maps; declare `entrypoint: true` explicitly; keep the advisory-note set unchanged; gate in order build, check, test, baseline.sh, gate-diff.sh (ignores profileDigest), `tools --check` for all three harnesses (entry `dist/src/cli.ts` build output `dist/src/cli.js`); commit with explicit paths, never docs/generic-transforms-*.md; never push.
