# Portable bundles and removal of installer-owned hooks

Status: Planned

## Decision and scope

The user clarified that **hooks are the client-specific capability to remove**. This replaces the previous revision, which incorrectly retained hook emission. Remove hooks as an installer kind and remove their runner, native registrations, event/effect profiles and payload contracts. Rename the existing composition-only `plugin` kind to `bundle`. Keep MCPs, skills, rules, agents and commands, with an optional concise guide skill for bundle discovery.

This is planning only: current main still ships plugin and hook kinds. No reset/revert, implementation, push or publication is authorized by this plan revision. Work proceeds forward from local main. The earlier ADR-0020 implementation remains historical evidence, not an obligation to keep a hook runtime in this repository.

## Baseline and source evidence

Baseline: installer implementation `0e55684`, local integration/handoff `d73246e`, first bundle plan `b2cda29`. Current baseline previously passed 272 unit tests and 69 native checks; counts must change when removed features/tests are deleted.

| Area | Evidence | Action |
|---|---|---|
| Composition already exists | definitions/plugin.ts; contracts/plugin.yaml; contracts.ts definitionDependencies; selection.ts | Reuse components and closure; rename kind/package/manifest |
| Hook engine and runtime | src/hooks/, src/runtime/, definitions/hook.ts, contracts/hook.yaml, lib/harness-hooks.ts | Delete feature implementation and exports, retaining any still-used generic utilities elsewhere |
| Coupling into core | types.ts; models/harness.ts; lib/render.ts, harness.ts, contracts.ts, installation.ts | Remove hook-specific types, projector/context/validator/wiring and hook ownership notes |
| Shared utility exceptions | lib/tool-names.ts imports runtime/tool-name.ts; models/config-file-directive-evaluator.ts imports hooks/profile/directive-evaluator.ts | Move generic identity resolver/interface to core before deleting directories; preserve CLI tools --reverse and template evaluation |
| Hook outputs | profile hooks blocks contain registrations, transports, skeletons and client event fields | Remove entire hooks blocks, including OpenCode native plugin templates; no installer hook output remains |
| Build/package checks | scripts/build-assets.ts copies runtime/package.json; check-package.ts verifies runner and imports hook checks | Remove runner build/pack expectations and hook replay checks; keep generic definition/profile/install validation |
| Small-context reuse | render.ts links dependency instructions; skill invocation metadata; bundled evidence-kit | Add ordinary guide skill, without a new loader or discovery service |

## Final product boundary

- Exactly **six kinds**: agent, skill, rule, command, mcp, bundle. Remove hook; replace plugin rather than adding another kind.
- Bundle contract: bundles/<name>/BUNDLE.yaml; kind: bundle; schemaVersion 1; base name/description/version; nonempty unique components list; ordinary dependencies/annotations. Components reference the six retained kinds, including nested bundles. Existing closure deduplication/cycle semantics remain.
- BundleDefinition replaces PluginDefinition. Profile bundle: {resourcePath: ...} replaces plugin: {mode: bundle, resourcePath: ...}; remove the redundant mode. Preserve current bundle destination roots; BUNDLE.yaml/canonical copies are installer metadata, never native plugin packages.
- Optional README/LICENSE remain. Remove bundle assets allowance; procedural/runtime assets belong to component packages. Move legacy assets deliberately, never silently discard them.
- **No HOOK.yaml, hook: selectors/dependencies, hook contract/types, hooks profile blocks, event/effect vocabulary, compatibility matrix, emitters, runner installation, native plugin hook skeletons, hook.json, envelope or handler-decision API.** Do not retain a deprecated internal runtime, no-op hook kind or an external-hook passthrough kind.
- Canonical tool identities/references remain for agent capabilities, profile name/permission mappings and tools CLI/coverage/codegen. Remove their hook-only plumbing and claims about envelope tool.name. Move generic native-name reverse resolution out of the removed runtime. No tool payload schemas return.
- Retain skill/agent/command transforms, rule activation/aggregation, MCP installation/transport configuration, generic config merge/storage/transactions and installation scope behavior. Deleting hook machinery must not delete generic template/codec/path/reference functions used by retained kinds.
- Client-specific hook code/configuration belongs to the **consumer**, outside the installer. Skills/commands may explain supported consumer setup, but must not disguise automatic native hook installation inside a bundle, rule, script or MCP definition.

## User-owned native hooks must coexist safely

Users remain free to create native Claude Code hooks independently of ai-dev-tooling. Hook removal means the installer does not provide or own them; it does not prohibit their presence. Native registration uses the `hooks` section of `~/.claude/settings.json`, project `.claude/settings.json`, or project `.claude/settings.local.json`; script files can live in a user-chosen location such as `.claude/hooks/`. Users append entries while preserving existing settings. Claude Code's `/hooks` browser can inspect their source. These are native-client instructions, not a new portable hook contract. Verify current [official hook documentation](https://code.claude.com/docs/en/hooks#hook-locations) when implementing the migration guide.

After removal, install/update/remove/connect/status must not require, interpret, normalize, adopt, replace or delete a user's `hooks` section, hook scripts, or unrelated native plugin files. Their presence or modification alone must not cause installer drift/conflict or invalid-profile errors. Distinguish native user settings from removed canonical profile `hooks` fields: the latter remain rejected authoring configuration. If a native file also contains installer-owned settings, patch only the owned paths and preserve unrelated hooks/content; no whole-file replacement. Users may add hooks before or after installing portable components.

Legacy cleanup is the sole transition exception: the prior build removes only its provably owned registrations/resources and preserves user-added groups, including additions under the same event. Modified formerly managed entries produce an explicit conflict/manual-review path, never a broad deletion. New hook-free operations do not claim ownership of legacy or user-created hooks. A user hook may intentionally block tool execution or modify files; this is client behavior, not an ai-dev-tooling compatibility failure, and does not justify deleting or disabling it.

## Small-context bundle discovery

Initial addition: ordinary **skill:use-evidence-kit** included in bundle:evidence-kit. No automatic guide generation, bundle entrypoint field or extra command framework.

- Short trigger description and keywords advertise when the bundle helps; use existing invocation flags, without forcing alwaysInPrompt or preloadSkills. Client-specific discovery guarantees are not promised.
- Body target <=400 words excluding generated contract/link metadata: intent -> component -> when to open it. Evidence example routes to skill:evidence-notes, rule:cite-evidence and command:record-evidence. Do not copy procedure bodies into the guide.
- Declare normal dependencies on relevant components so the existing renderer provides installed instruction links. Never depend on the containing bundle; component closure is deduplicated. Standalone guide installation also installs its dependencies.
- Open only the procedure needed for the user's request. No global always-on “load every bundle” rule. Source list describes availability to install; status describes installed items. Tool/auth availability still needs checking when execution is requested.
- A normal command delegating to the guide may be added later only if invocation evidence warrants it; initial scope adds the skill only.
- Context saving does not alter rule activation or MCP configuration. Always-on rules still consume context; authors choose on-demand rules where appropriate. No hook activation exists in the final installer.

## Breaking migration and ownership

Avoid permanent plugin/bundle aliases and hook compatibility subsystems. Retain a known prior installer build for **legacy cleanup before upgrading**. Explain this prominently in release/migration documentation.

1. With the old build, inspect status/dry-run and remove legacy hook roots and plugin roots whose installed closure contains hooks. An agent/skill root can also depend on a hook: remove/reconfigure any such root. Preserve independently selected/shared retained components through existing ownership rules. Remove managed hook registrations/copied runners and connected outputs with the build that understands them, at every actual artifact/direct/connected destination; do not assume removing an artifact alone disconnects all projects.
2. Preserve desired hook behavior in the consumer's explicit client-specific installation mechanism, with separately authorized setup and tests. No personal configuration changes occur during this installer implementation.
3. Migrate source packages/profile fields and install hook-free bundles with the new installer. Do not delete user-authored native hooks or arbitrary native plugin directories. Unowned remnants need a documented manual review, not broad directory removal.

New installer must reject legacy plugin/hook packages, removed profile fields and legacy snapshot kinds/ids with actionable prior-build cleanup/reinstall instructions **before writes**. Detect mixed new/legacy collections rather than silently ignoring legacy folders. Never rewrite state digests/ids by hand, hide registrations by deleting state, or silently drop hook dependencies. Clean snapshots of retained kinds must continue to load. No need to change unrelated definition/state versions unless a real retained schema change requires it; hook envelope/config versions disappear rather than gaining a new number.

## Ordered implementation and commits

### 1. Architecture and migration contract

- [ ] Add the next ADR (currently 0021): six kinds, lightweight bundles, no installer hooks/runtime, consumer-owned native integrations, concise guide skill and explicit breaking cleanup strategy. Mark hook portions of ADR-0012/0013/0017/0018/0020 and relevant later hook decisions superseded in the index; inspect all relevant ADRs, retain accepted historical text.
- [ ] Update project.devlang/composition.devlang, README/architecture intent and breaking CHANGELOG. State that canonical identity is retained while the hook envelope/decision API is removed.
- [ ] Before code deletion, review the old-build cleanup path against actual connected/direct/artifact ownership behavior; prove it in temporary fixture roots. Stop rather than invent destructive cleanup where ownership cannot be verified.

### 2. Delete hooks and simplify the core

- [ ] Remove HookDefinition/exports, hook kind/id regex/scaffold/instructions/dependency special cases, hooks contract and hook-only common schema definitions, HookProfileDefinition/types and hook profile validation. Reject obsolete profile hooks fields with migration guidance; do not silently ignore them.
- [ ] Relocate shared identity resolution from runtime/tool-name.ts and shared DirectiveEvaluator typing from hooks/profile before deleting src/runtime/, src/hooks/ and lib/harness-hooks.ts. Audit all imports/callers; preserve generic JSON/path helpers only if still used. Keep core harness-agnostic.
- [ ] Remove Harness.hooks/hookProfile, scope remapping of hook paths and advisory hook introspection; simplify render to retained content/MCP/bundle rendering without projector registry, hook sink, projection context or native registration branches. Preserve file/config collisions, canonical copies and resource/link mapping.
- [ ] Remove all shipped profile hooks blocks and synthetic hook profile fixture variants; remove native event/permission/wrapper templates and hook-only notes. Preserve agent tool permission/name contexts when used by retained capabilities; do not confuse those with permission.request hooks.
- [ ] Remove bundled/hooks/block-dotenv-reads and related hook resources. Audit bundled definitions for hook dependencies/components and remove/revise them explicitly, with diagnostic coverage for external legacy references. No hidden script-based replacement guard.
- [ ] Audit GroupMerge/merge: groups, hook otherSources warnings and ownership paths. Delete group-merging strategy, types and hooks-only tests only after verifying no retained caller; preserve ordinary MCP config entry merge, managed instruction blocks, generic transactions/recovery and shared-rule composition.
- [ ] Remove runtime asset copying/package requirements in build-assets/check-package and hook-only package checks. Verify dist cleanup removes orphan compiled hook/runtime files; packed package contains none. Remove no-longer-used dependencies only with evidence/lockfile update.
- [ ] Keep tool registry/catalog/generated helpers and tools CLI; remove hook selector gathering and runner-table-only APIs where unused. Preserve native mapping/context coverage and generic source neutrality.
- [ ] Commit a coherent buildable deletion slice, combining dependent core/schema/test changes as needed. No partial no-op hook behavior.

### 3. Rename composition and add the guide

- [ ] Rename plugin.ts/plugin.yaml to bundle.ts/bundle.yaml, KINDS, definition union/exports, ContentKind exclusions, id patterns, authoring, source layouts, create/describe/list/install/remove help/messages and native profile metadata block. Update all references to bundle:<id> and BUNDLE.yaml; explicitly diagnose old forms.
- [ ] Rename bundled/plugins/evidence-kit to bundled/bundles/evidence-kit and keep existing skill/rule/command components. Bundle cannot include hooks. Preserve resource relocation/canonical copy behavior for retained package resources.
- [ ] Author bundled/skills/use-evidence-kit/SKILL.yaml and add it as a component, following the small-context contract above. No generated component wrappers or new runtime/inventory CLI.
- [ ] Verify nested bundle selection, dependency closure, independent component installation, update/remove reachability and existing scope/multi-harness layouts.

### 4. Tests and validation

- [ ] Delete hook/runner unit suites, native replay checks and fixtures that solely exercise removed features; remove hook-only architecture guards. Keep historical captures/design/results under plans as historical records, with clear superseding pointers. Do not carry obsolete tests into a compatibility layer just to preserve counts.
- [ ] Preserve/add synthetic retained-kind tests: contract/legacy errors, clean versus legacy installed state, failure-before-write, old-build cleanup fixture evidence, nested/shared bundle closure, roots/dependencies, dry-run, drift/conflicts/recovery, source provenance and multi-harness operation.
- [ ] Remove imports of hook checks from check-package; retain source-neutrality/profile validation, temporary install/idempotence/remove checks and generated tool artifact checks. Delete/simplify profile-check runner infrastructure only if no remaining check needs it.
- [ ] Add coexistence regressions: native hook settings/scripts exist before install, are added after install, and change between update/remove operations. Exercise install/update/remove/connect/status and dry-run using synthetic unmanaged keys/resources; they must preserve hook data, avoid hook ownership and ignore unrelated hook changes for drift/conflict. Verify shared-file edits preserve unowned values (and comments/formatting where the codec supports them). Preserve scripts byte-for-byte. Validate actual Claude Code path mappings through CLI checks, not real-profile unit fixtures.
- [ ] Legacy cleanup fixture checks prove separately added groups under the same event survive prior-build removal and modified managed groups fail without writes. Hook settings presence must not be mistaken for obsolete canonical profile configuration.
- [ ] Guide tests verify concise routing, valid installed links, no procedure-body concatenation/preloading and no guide->bundle cycle; retain client invocation limitations. Real profile validation remains CLI work, not real-profile unit fixtures.
- [ ] Prepare the new single synthetic golden: hook registrations/runners/configs disappear; bundle ids/manifests replace plugin ids; guide changes limited to intended outputs. Obtain the existing required user review before accepting golden changes. No per-client goldens.
- [ ] Run npm run build/check/test, generated tools/docs checks, git diff --check and packed-artifact inspection. Audit src/build outputs for residual hook/runtime code and test retained CLI tools --reverse after relocating generic identity resolution. Record new counts; prior 272/69 counts are not acceptance targets.

### 5. Documentation and consumer handoff

- [ ] Document independent native hook creation, settings scopes, append-not-replace guidance and user-owned settings preservation; explicitly state that portable component installation does not require removing personal hooks.
- [ ] Update current docs/READMEs/field coverage/kind diagrams, CLI examples, profile schema guidance and bundled/test/script indexes. Archive or label hooks-design/client hook matrices as historical; do not advertise unsupported installation, envelope or hook security enforcement.
- [ ] Update repository AGENTS.md/authoring rules as needed so the supported kind list and tool-reference guidance no longer promise hooks. User/session instructions take precedence; documentation updates do not broaden implementation authorization.
- [ ] Update the private agent-tool-caching plan before its implementation: its previous envelope-3/installer-hook migration is superseded. It must own native registration, transport/parsing, wrappers/results, errors, bounds/timeouts and client setup/cleanup, in addition to payload adapters. It may use this installer for hook-free skills/rules/agents/commands/MCP/bundle assets only. Do not pretend the new installer supplies any hook runner or normalized envelope.
- [ ] Consumer integration requires its own revised plan and support validation; do not copy the entire deleted installer framework into it by default. Explicitly decide the smallest client-specific mechanism there. Consumer policy may keep canonical identity constants, but native name/event adapters are consumer-owned.
- [ ] Update consumer plugin-to-bundle packaging/install examples as a separate repo change; do not silently modify its code or personal settings during this installer task.
- [ ] Record commits, actual validations, legacy cleanup prerequisites, retained kind behavior, guide usage and remaining consumer/release work. Update plans index/handoff. No merge/push/publish without separate authorization.

## Readiness and limits

Deletion-heavy and simpler at runtime, but broader than the earlier rename-only proposal. Main risks are stranding old managed registrations and deleting shared utilities still used by retained kinds. The cleanup-first breaking strategy and targeted utility relocation are part of the work, not optional polish.

Ready to implement the six-kind boundary and guide skill after source-backed old-build cleanup verification. Seamless legacy in-place migration is intentionally out of scope; if required, revise this decision before implementation. Current repository behavior is unchanged by this planning revision.

## Revised planning checkpoint

Verified source/caller evidence, six-kind scope, retained utility locations and unchecked implementation steps. Documentation-only revision passed npm run build, npm run check (69 recorded native regressions), npm test (272 passed), and git diff --check. No runtime, golden or consumer code changed. Private consumer plan/index now warn that installer-envelope migration is superseded and native hook integration must be replanned. Current passing counts describe the existing hook-enabled baseline, not the future deletion.

User-hook coexistence clarification: added explicit settings/script preservation and pre/post-install regression gates. Documentation-only update passed build/check/test (272 unit tests, 69 native regressions) and diff checks; implementation remains planned.
