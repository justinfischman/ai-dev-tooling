# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

Every change updates this file in the same change (see the documentation rule in [docs/README.md](docs/README.md)).

## [Unreleased]

`package.json` is at 0.2.0 and the repository has no release tags, so everything below is unreleased.
The entries were backfilled on 2026-10-20 from `git log` starting at `47197ce` (2026-10-16); the earlier nine
commits predate the TypeScript rebuild and are not listed. Short hashes refer to commits. Items marked
**BREAKING** carry `!` in the commit subject and a `BREAKING CHANGE` footer.

### Changed

- **BREAKING** The five identical `rule-global-{claude,cursor,copilot,gemini,windsurf}` packages (about 20 KB of byte-identical references each) are replaced by one `rule-global` (v2.0.0, about 2.5 KB, `always`). Its `references/` are gone: design, Python, TypeScript and security sections already exist as path-scoped rules, and the never-break-tests, never-relax, command-discovery, input-sanitization and delegation sections duplicated always-on rules. Kept the unique parts: object-first design, file size, pilots, degradation stop, post-change audit report, Git conventions, protected-path and DEVLANG notes. Reinstalling leaves stale `rule-global-*` files in client directories; delete them there.
- Documentation: `docs/definition-field-coverage.md` counts corrected to 38 rules and 142 packages; `docs/client-compatibility.md`, `docs/harness-transforms.md` and `src/harnesses/README.md` describe the `hooks` profile block.
- `rule-task-intent-and-execution-fit` shrunk from about 6.3 KB to 1.2 KB (v1.1.0): dropped the router-specific `references/execution-fit.md`, the tool-discovery section (covered by the `mcp-tool-discovery` skill) and boilerplate; kept intent resolution, the objects/actions table and the retry note.
- **BREAKING** The CLI no longer defaults to the `codex` harness: `--harness <name>` is required wherever a harness applies. Reserved `annotations.metadata` key prefixes are now derived from the profiles in `src/harnesses/`, and help text no longer names harnesses. `tests/harness-agnostic.test.ts` forbids profile names in `src/**/*.ts`.

### Added

- `hook` definition kind (definition side only; no profile renders hooks yet): `HookDefinition` (`src/definitions/hook.ts`), contract `src/contracts/hook.yaml` (`hooks/<name>/HOOK.yaml`), `EventCatalog`, six `HookRule` classes and `HookValidator` in `src/hooks/`, `create hook:<name>` scaffold, `describe hook`, and `{path:}` dependency extraction for hook handlers. Only `tool.before` is registered in the catalog. `render` rejects hook items with `hook rendering is not implemented yet`. Hooks are the seventh kind in `KINDS`; the wildcard selector pattern, CLI help and `describe` usage derive from it. `definitionDependencies` and `packageDefinition` are now async and map `{path:<folder>/...}` folders to kinds from the loaded contracts' `directory:` values, so `plugins/` and `hooks/` references now resolve (previously ignored). Plan: `plans/hooks/`.
- Hook profile block (Phase 1 step 2, no rendering yet): `src/contracts/harness.yaml` gains a required `hooks` object (`mode: config | file | none`, `resourcePath`, `events` keyed by canonical event with `native`, `effects`, optional `selector`, `matcherJoin`, `input`, `output`, `snippet`, plus `config` or `file`, optional `notes`); `HarnessDefinition.hooks` is a discriminated union on `mode` (`src/types.ts`); `src/lib/harness-hooks.ts` enforces the per-mode rules and checks events and effects against the `EventCatalog`; `Harness` exposes `hooks` and a read-only `hookProfile`. New objects in `src/hooks/profile/`: `HookProfile`, `EventBinding`, `SelectorMapper`, `Matcher`, the `DirectiveEvaluator` interface and `toolRef`; `src/models/config-file-directive-evaluator.ts` adapts the existing directive engine to it (no directive is re-implemented). The three bundled profiles declare `tool.before` (Claude Code and Codex `mode: config`, OpenCode `mode: file` with the v2 plugin template); `Harness.forScope` remaps hook paths; hook fields a profile reads (for example `$hook.handler.timeoutSeconds`) are no longer advisory. Fixture profile `tests/fixtures/profiles/synthetic.yaml` (invented native names) and `tests/hook-profile.test.ts`. Selector templates read `$hook.selector.tools[]` with `$key: $selector`, like agent tools.
- Hook projection seam (Phase 1 step 3, no emitters yet): `src/hooks/projection/` with `KindProjector` and `ProjectorRegistry`, `OutputSink`, `ProjectionContext`, `CompatibilityPolicy` (`StrictCompatibility`, `SkipAwareCompatibility`), `HookRegistration`, `RegistrationBuilder`, `RunnerLocator`, `HookEmitter`/`EmitterRegistry` and `HookProjector`, wired by `createHookProjector` and `createProjectorRegistry`. `render(selection, harness, destination, projectors?)` consults the registry once per item before its per-kind branches and implements `OutputSink` over its file, config and note helpers; hook resources are relocated to the profile's hook `resourcePath`. Rendering an unsupported hook now fails with the unmet event, effect, selector or mode (or is skipped with a note for `onUnsupported: skip`); a supported hook still fails with `hook rendering is not implemented yet: no emitter registered for mode <mode>`. Existing kinds render byte-identically (golden files unchanged). Tests: `tests/hook-projection.test.ts`, `tests/architecture.test.ts`.
- Hook emitters (Phase 1 step 5): `ConfigGroupEmitter` (profile `mode: config`; a `ConfigOutput` with the new optional `merge: 'groups'` field, groups of several hooks combined per native file and section by `render`), `GeneratedFileEmitter` (`mode: file`), `NullEmitter`, `RunnerInstaller`, `RunnerConfigBuilder`, `RunnerAssets`/`DirectoryRunnerAssets`, wired by `createEmitterRegistry`. Each hook gets `<resourcePath>/runner/` with the compiled runner, `package.json` and `hook.json` (handler with `{path:}` tokens resolved, plus the profile's `input`/`output` data). `ProjectionContext` gains `harnessName` and `outputPath`; `EmitContext` carries harness, digest, resolved handler and resource directory; `HookProfile.evaluate` exposes the directive engine to emitters; `Matcher.names()` and `HookRegistration.argv` serve generated-file mode. The bundled profiles now carry the `input`/`output` mapping data from the Phase 0 fixtures (and the OpenCode plugin template calls the runner); group templates use `$runner` instead of `{runner}`. Profile `hooks.notes` is added as a note per rendered hook (Codex: review in `/hooks`). Golden files include `hook:guard` and `hook:audit` (compiled runner files are masked); the plugin note now reads "hook components are rendered; native plugin hook files are not." Merging groups into an existing native file at connect time is still the entry-level strategy (step 6). Tests: `tests/hook-emitters.test.ts`.
- Hook runner (Phase 1 step 4): `src/runtime/` compiles to `dist/src/runtime/*.js` (shipped under `dist/src`) and is the only command a client registers. Objects: `RunnerConfig` (`hook.json`, validated by `parseRunnerConfig`), `InputMapper`, `Envelope`, `Decision`, `ProcessHost`/`SpawnProcessHost`, `DecisionParser`, `ErrorPolicy`/`FailOpen`/`FailClosed`, `OutputMapper`, `HookRunner`. A `{"type":"module"}` `src/runtime/package.json` is copied to `dist/src/runtime/` by `scripts/build-assets.ts` and `scripts/check-package.ts` asserts it and `run.js` are present. The runner's default path matches `ResourceRunnerLocator` (`runner/run.js`). Nothing installs the runner yet (emitters are step 5). Tests: `tests/hook-runner.test.ts` (fake `ProcessHost`, real handler end to end), `tests/error-policy-contract.test.ts`, runtime import check in `tests/architecture.test.ts`.
- Documentation set: `docs/README.md` index with a documentation rule, `docs/ARCHITECTURE.md`, `docs/adr/` (template, index, ADR-0001 to ADR-0012), this changelog, READMEs for `bundled/`, `src/lib`, `src/harnesses`, `src/contracts`, `tests/` and `scripts/`, status lines in `plans/`, and an extended `project.devlang`.
- Token usage: `usage` command reporting context growth from the session transcripts a harness profile describes (`ecfc623`).
- Context rules `rule-compact-context-at-phase-boundaries` and `rule-bounded-context-reads` (`ecfc623`).
- Agent `preloadSkills`; agent skills now load on demand unless named there (`ecfc623`).
- Agent capabilities as groups of prefixed tools (`mcp:<server>.<operation>`, `client:<operation>`), exposed to profiles as `$agent.TOOLS[]`; all bundled agents declare `client:skill` (`fb3f3b0`).
- Profile language: directive maps (`$from`, `$use`, `$map`, `$key`, `$else`, `$unique`, `$default`, `$required`) with uppercase tool metadata (`1eb4d26`); `$when`, `$assert`, `$into`, `==`, list splicing and `{name:arg}` runtime actions (`23b327a`); file encoding inferred from the output path (`2cd5c25`); advisory fields derived from contract `nativeFields` (`485fcb8`).
- `invocation.alwaysInPrompt` for skills, `disabledByDefault` for MCPs, and boolean expression templates in profiles (`723381a`).
- Generic `embedContract` transform option, set to `false` for rules in all profiles (`d8ab636`).
- Golden-output test guard for every harness profile (`c4d74a7`).
- `--scope project|global` and `--target` direct installation using scopes declared by each harness profile (`02b3451`).
- Installation of complete skill directory packages with harness resource mappings and rewritten links (`efd9fba`).
- Documentation: hooks design proposal (`f3a67f8`), bundled field coverage audit (`ffab291`), definition formats and examples (`c3ff62c`), declarative transforms (`7ea2429`), file objects and templates (`88f07d2`), skill packages (`fa1d1a8`), scope layouts (`5f26192`), requirements and migration guidance (`1680bee`).
- TypeScript CLI with canonical YAML objects, package-owned harness profiles, local and Git sources, transitive selection and a managed lifecycle (install, connect, update, status, remove, recover) with ownership checks, drift detection, locking and recoverable transactions (`47197ce`).

### Changed

- **BREAKING** (`47197ce`): replaced the previous CLI and ownership format; use a fresh artifact directory and explicitly connect project targets.
- **BREAKING** (`fdbcf50`): kind-specific YAML package entrypoints and document/layout contracts replace generic source records; installation state schema 2.
- **BREAKING** (`0f1b081`): actor requirements, input/output contracts, permissions, invocation policies, UI metadata and MCP scopes became typed fields; managed snapshots use state schema 3, so older artifact directories require a fresh root.
- **BREAKING** (`800253c`): harness profiles declare `mcp.fields` expressions instead of `mcp.dialect`; MCP conversions, capability permission mappings and section migrations moved into profile data.
- **BREAKING** (`9df8a83`): profiles use readable field templates and transport sections instead of operation expressions; `ConfigFile`, `HarnessFile` and `AgenticDevItemFile` objects derive values.
- Profiles replaced named converters with directive syntax and `{name:arg}` actions; native output stayed byte-identical (`23b327a`).
- Merged `capabilities` and `capabilityRequirements` into one grouped list (`fb3f3b0`); capability declarations became optional (`0093510`).
- Core bundled skills made model-invocable (`9186e43`); always-on rule text no longer repeats boilerplate or the contract (`d8ab636`).
- Consolidated the canonical collection under `bundled/` (`a1e0d74`).
- Native outputs aligned with documented client formats, including OpenCode V2 `mcp.servers` with JSONC-aware ownership (`1cf6a22`).
- Installation state no longer writes YAML aliases, so large closures reload (`116a2d4`).

### Fixed

- `$assert` is evaluated before `$when`, so filtered entries are still checked (`9d15485`).
- Advisory path scope of rules is preserved in rendered instructions (`d2581fb`); OpenCode installs scoped rules as general instructions (`758f9ba`).

### Tests

- Removed tests that depended on the live bundled collection or its counts (`a9c0e4d`); added closure verification for the knowledge-graph skill (`521f7ff`).
