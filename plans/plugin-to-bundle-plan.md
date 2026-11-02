# Replace plugin manifests with portable bundles

Status: Planned

## Scope and intent

User approved keeping reusable component composition while dropping the expectation of portable native plugins. This plan changes the installer-owned kind `plugin` to **`bundle`** and adds a small authored guide skill for the bundled example. It does not implement the change, start a new native plugin abstraction, or change hook runtime/payload contracts. Continue from local main; no reset/revert, push or publication.

This is primarily a rename/removal/migration, not a new composition engine. The current PluginDefinition already has only `components` plus base metadata; selection already installs the full transitive closure. Native hook emission must remain: an OpenCode hook may be implemented as a native plugin file, independently of whether a collection uses bundles.

## Source-backed baseline

Reviewed local main after integration of `0e55684` (handoff commit `d73246e`). Baseline implementation has 272 unit tests and 69 native CLI checks; those are existing results, not tests of this proposed change.

| Existing capability | Source | Implication |
|---|---|---|
| Composition manifest | src/definitions/plugin.ts, src/contracts/plugin.yaml | Plugin already means portable composition; no native runtime/marketplace definition exists |
| Components enter normal dependency closure | src/lib/contracts.ts definitionDependencies; selection.ts select | Reuse dependency installation, deduplication, removal reachability and source handling |
| Portable metadata output | render.ts entryTarget/resourceTarget/plugin branch | Current manifest output is a portable bundle, not a native plugin package |
| Profile manifest locations | types.ts, models/harness.ts, harness YAML plugin block | Rename profile metadata block and remove the sole-value mode selector |
| Lazy dependency instruction links | render.ts related instructions; SkillDefinition invocation | Normal authored skill can list entry procedures without concatenating all instructions |
| Source inventory | cli.ts list returns id/version/description/dependencies | Already lists source availability; it does not prove those items are installed |
| Installed inventory | installation.ts installationStatus returns selections/items/provenance | Already distinguishes roots and installed closure; do not invent an installed-bundle discovery service |
| Working example | bundled/plugins/evidence-kit/PLUGIN.yaml | Rename one shipped composition manifest; components stay independently usable |

## Target contract

- Exactly seven kinds remain: agent, skill, rule, command, mcp, hook, **bundle**. Replace plugin rather than adding an eighth kind.
- `bundles/<name>/BUNDLE.yaml`, `kind: bundle`, base schemaVersion 1/name/description/version, nonempty unique `components: kind:name[]`; preserve ordinary optional dependencies and annotations. No copied definitions, tool schemas, native runtime/marketplace fields, auth or activation settings.
- Components may include bundles. Reuse current closure cycle handling/deduplication; do not introduce a separate composition graph or change existing cycle semantics.
- Type `BundleDefinition` replaces PluginDefinition; ContentKind excludes bundle as it excluded plugin. Use `bundle:<name>` selections/dependencies/wildcards.
- Profile `bundle: {resourcePath: ...}` replaces `plugin: {mode: bundle, resourcePath: ...}`. Remove the redundant mode enum. Preserve current bundle destination roots to minimize relocation. Generated `BUNDLE.yaml` plus optional README/LICENSE are installer metadata, not native client plugins. Retain the existing byte-identical canonical copy mechanism.
- Remove bundle `assets` allowance: runtime/procedure assets belong to the relevant component packages. Existing plugin assets need to move to an owning skill/command/etc. Do not discard an author's assets or silently install them as executable bundle behavior.
- Preserve normal per-component profile rendering, capability diagnostics, dependency ownership and offline installation. No native plugin manager, marketplace registration, native package conversion or plugin execution.

## Discovery with small context

Use **one ordinary authored guide skill per bundle when useful**, not automatic guide generation, a new kind, or a requirement for every bundle. Initial example: `skill:use-evidence-kit`, included as a component of `bundle:evidence-kit`.

- Description: a short, specific trigger explaining that the skill selects evidence-kit procedures for the requested task. Keywords include the bundle name and relevant user intents. Use existing invocation metadata to allow discovery/user invocation without alwaysInPrompt; only claim automatic listing/invocation where the profile supports it. Do not promise equal client discovery behavior.
- Body stays small (target <= 400 words, excluding renderer-added contract/link metadata): a few rows mapping intent to component id and when to use it, plus an instruction to open only the selected procedure. Example: recording verified observations -> skill:evidence-notes; constraints -> rule:cite-evidence; user-invoked capture -> command:record-evidence.
- Guide dependencies name the relevant normal components so the renderer adds valid installed instruction links. Never make the guide depend on its containing bundle: that creates an unnecessary cycle. Bundle components may include both the guide and original components; closure deduplicates them.
- The guide contains routing information, not copies of component instructions, native tool names or runtime payload contracts. Existing skills/commands remain the canonical procedure definitions. No hardcoded install paths or client-specific slash-command spellings.
- An optional matching COMMAND.yaml may later depend on the guide and delegate `$ARGUMENTS` to it if actual client invocation needs it. **Initial scope adds the skill only**, avoiding a duplicate command when skill invocation suffices. Commands remain optional normal components, never required bundle metadata.
- No global always-on rule or automatic “load every bundle” instruction. Opening the guide does not cause reading all linked files; preserve the renderer's existing “only when its procedure applies” behavior. Installation does not preload all guide dependencies into every agent's context.
- Discovery versus availability: source `list` says available to install; `status --json` says installed. A guide must not describe an uninstalled component as usable. The guide's declared dependencies ensure its supported procedures install with it; missing tool/auth/runtime access remains an explicit capability limitation.
- Context limit: installing the bundle still configures MCPs, registers hooks and activates rules according to their definitions. A guide does not make always-on rules, hooks or services lazy. Authors choose on-demand rules and narrowly scoped hooks where appropriate; no silent change of activation/permissions in this rename.

## Compatibility choice

Prefer a clear **breaking authoring/layout rename**, not permanent plugin/bundle aliases or dual canonical definitions. Old source roots, profile plugin blocks, persisted plugin selections and snapshots must not be silently treated as native plugins or silently ignored.

Keep the previous compatible installer build available for legacy removal. Document **before upgrade**: inspect/dry-run and remove old plugin-root installations using that build, migrate source/profile references and assets, then install the bundle version using the new build. Independently selected/shared components remain protected by the existing closure ownership rules. Never manually rewrite state ids/digests or delete ownership records. If an automatic state migration becomes a requirement, design and test it separately; it is outside this deletion-focused plan.

New installer detects legacy plugins/PLUGIN.yaml and profile plugin declarations with actionable migration errors. For old persisted snapshots, detect legacy kind/ids before generic “invalid kind” parsing and point to the prior-build removal/reinstall procedure; status/update/remove must fail without writes. Do not bump unrelated envelope/config schemas for the kind rename. Select an actual release version later; no release/push is authorized here.

## Ordered implementation and commits

### 1. Decision, contract and source migration

- [ ] Add the next available ADR (currently 0021) recording portable bundles, explicit breaking migration and guide-skill choice; retain earlier accepted ADRs as history and update their index references.
- [ ] Update composition.devlang/project.devlang kind/ownership descriptions. Native hook plugins stay an implementation detail of profiles, not an installer kind.
- [ ] Rename src/definitions/plugin.ts -> bundle.ts and contracts/plugin.yaml -> bundle.yaml; update definition union/exports, KINDS, ContentKind, common.yaml id regex, authoring scaffold, descriptions/help and validation. Keep strict TypeScript and generic core.
- [ ] Rename bundled/plugins/evidence-kit/PLUGIN.yaml to bundled/bundles/evidence-kit/BUNDLE.yaml and update canonical references. Preserve existing components and versions deliberately; document the authoring break.
- [ ] Source loader rejects legacy plugin packages explicitly, including mixed old/new roots, instead of ignoring the old directory. Add obsolete-field errors for profile plugin/mode usage and removed assets layout.
- [ ] Commit a coherent contract/source slice only once it builds and affected validation passes; combine with step 2 if needed to keep a working commit.

### 2. Rendering, profiles, CLI and lifecycle

- [ ] Rename profile `plugin` to `bundle`, remove mode, update harness contract/parser/model/mapped resource paths and all three shipped profiles plus synthetic fixture/helpers. Preserve existing destination roots and event-level hook templates.
- [ ] Update render.ts manifest/resource branches, canonical copies, path-token mapping and notes for BUNDLE.yaml. Keep component rendering and native hook emitter code intact. Remove misleading native-plugin caveat prose; do not delete `.opencode/plugins/*.ts` hook outputs.
- [ ] Update create/list/install/remove/describe/help messages, selectors and scaffolding; retain source/local/Git/--bundled behavior. Source list and installed status remain distinct. No new inventory CLI is needed for initial guide-skill scope.
- [ ] Installation/state parser: legacy plugin diagnostics before current-kind parsing, no automatic state mutation. Test known old snapshot fixture behavior, source provenance/digests, shared components, nested bundles, updates/removal, conflict/drift, dry-run and multi-harness roots. Ensure errors do not strand undocumented destructive recovery steps.
- [ ] Check every compiled-source consumer/export and external API rename; TypeScript source is authoritative, build generates JS. No blanket string replacement of the word plugin in native hook code or unrelated documentation.
- [ ] Update temporary native CLI checks currently named hook-plugin.ts to describe bundle composition; keep real profile tests in CLI checks and generic units synthetic.

### 3. Add the evidence-kit guide skill

- [ ] Author bundled/skills/use-evidence-kit/SKILL.yaml with normal typed inputSchema, concise trigger metadata/invocation policy and task-routing body as specified above. No new guide/entrypoint field on BUNDLE.yaml.
- [ ] Declare dependencies on the existing relevant component definitions; include guide id in evidence-kit components. Do not change existing rule activation or force preloadSkills/alwaysInPrompt.
- [ ] Verify generated guide paths/links in invented layout variants and inspect the shipped profile outputs via CLI checks. Metadata-only discovery must not embed all procedure bodies or MCP credentials/config.
- [ ] Document optional per-bundle guide authoring and when a normal command wrapper helps; defer such a wrapper unless invocation evidence warrants it.

### 4. Tests and review

- [ ] Synthetic contract tests: bundle identity/components requirements, kind rename/rejected old forms, scaffolds, package layout, no copied/native runtime fields, assets migration diagnostics.
- [ ] Synthetic closure/lifecycle tests: nested composition, shared component deduplication, current cycle semantics, component dependency inclusion, roots versus dependencies, remove/reinstall/update without deleting separately selected content, profile scope mappings, state failure atomicity.
- [ ] Synthetic guide rendering: contains concise routing and installed links, no full dependency bodies or automatic preload; standalone guide dependencies install correctly, no guide->bundle edge. Verify invocation metadata handling including unsupported-field diagnostics, not guaranteed universal invocation.
- [ ] Preserve hook capability/native result checks and installed-runner semantics from ADR-0020. A bundle containing a hook behaves like selecting that hook directly.
- [ ] Regenerate the single synthetic golden, inspect only intended kind/manifest/profile-guide changes, and obtain the existing required user review before accepting a golden diff. Keep real profiles/captures out of unit tests.
- [ ] `npm run build`, `npm run check`, `npm test`, generated artifacts current and `git diff --check`; record actual counts. No MCP services, personal settings, global installations or publishing during validation.

### 5. Documentation, external consumer and handoff

- [ ] Update README, CHANGELOG (breaking), docs/definitions/architecture/CLI/harness-transforms/hooks-design, kind/field coverage docs, src/contracts/lib/harnesses/hooks READMEs, bundled/scripts/tests indexes and affected plans. Distinguish native plugin terminology that remains correct from the removed canonical kind.
- [ ] Update plans/README.md and the current handoff with implementation commits, migration prerequisites and validation. Do not describe the planned guide or bundle kind as shipped before implementation.
- [ ] Record follow-up in the private agent-tool-caching migration plan: plugins/*/PLUGIN.yaml -> bundles/*/BUNDLE.yaml, kind/selection references and docs/install examples; preserve its native adapters and envelope-3 migration. Do not silently change consumer code during installer planning/implementation.
- [ ] Document install/reinstall examples, legacy prior-build removal procedure, guide-only versus full-bundle install semantics, actual activation effects and context limits. Existing installations need a documented supported path before release.
- [ ] Finish logical validated commits with a clean worktree; no push/publish/merge without separate authorization. Use an isolated worktree for implementation if requested or needed to preserve main.

## Readiness and risks

YELLOW: most engine capability is already implemented; the risk is the externally visible kind/profile/state rename, not native runtime complexity. The only additive feature is an ordinary short guide skill. No new generic discovery service, generated component wrappers, marketplace compatibility layer or payload schema abstraction is justified.

Plan is ready for implementation with the explicit breaking migration above. If preserving seamless in-place legacy-plugin upgrades is required, revise that choice before implementing state parsing; do not grow a hidden compatibility subsystem. The current repository still ships the plugin kind until this plan is executed.

## Planning checkpoint validation

Source paths and current composition/discovery behavior were checked. This documentation-only checkpoint passed `npm run build`, `npm run check` (69 recorded native regressions), `npm test` (272 passed), and `git diff --check`. No runtime, golden, personal settings or consumer code changed. These checks validate the current baseline, not completion of the proposed bundle migration.
