# src/hooks

Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](../../docs/adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](../../docs/tool-names.md)); no definition, hook or code writes a native tool name or branches on the client. Selector mapping reads the profile's `tools` table, so `src/hooks/` contains no native names. The projection context and `EmitContext` carry a `ToolDescriptorSet` (the `ToolRegistry` of the install closure): the compatibility policy uses it to decide `rewrite-output` on MCP tools, and `RunnerConfigBuilder` writes its MCP descriptors (`mcpTools`, with `mcpIo`) into `hook.json`.

Hook objects. Definition side (the canonical event vocabulary and the validation of a `HookDefinition`,
`../definitions/hook.ts`, contract `../contracts/hook.yaml`) and the profile side (a read-only view of a harness's
`hooks` block). The projection seam (compatibility, registration building, `HookProjector`) is in `projection/`; emitters and the runner installation are there too; the runner itself is in `../runtime/`. Design: `plans/hooks/04-object-design.md`.

| Path | Responsibility |
|---|---|
| `vocabulary/event-catalog.ts` | `EventSpec` (one event: allowed effects, takes a tool selector) and `EventCatalog` (closed lookup). The only place the canonical vocabulary lives; adding an event is one registration in `index.ts`. |
| `validation/hook-rule.ts` | `HookRule`: `check(definition): string[]`. |
| `validation/rules.ts` | One class per rule: `EventKnownRule`, `EffectsAllowedForEventRule`, `SelectorMatchesEventRule`, `ToolsNonEmptyRule`, `OutcomeOnlyOnToolAfterRule`, `NoSecretLiteralRule`. |
| `validation/hook-validator.ts` | `HookValidator` runs the injected rules; `parseDefinition` calls `assertValid`. |
| `profile/hook-profile.ts` | `HookProfile`: `mode()`, `resourcePath()`, `notes()`, `binding(event)` (undefined when unsupported), `eventNames()`, `config()`, `file()`. Built by `Harness` from the parsed `hooks` block. |
| `profile/event-binding.ts` | `EventBinding`: native name, `supports(effect)`, `selectorMapper()`, `outcomeFor(event)`/`nativesFor(outcome)` (per-outcome native events), `outcomesFor(effect)` (from `effectOutcomes`), `guaranteesDenyPrecedence()` (profile `denyPrecedence`), `input()`/`output()`/`snippet()` templates. |
| `profile/selector-mapper.ts`, `profile/matcher.ts` | `SelectorMapper.matcherFor(selector)` returns a `Matcher` (`isAll()`, `text()`) by evaluating the profile's directive template; `profile/tool-ref.ts` gives templates the `$selector`/`$server`/`$operation` view of each tool reference. |
| `profile/directive-evaluator.ts` | `DirectiveEvaluator`: the narrow interface to the template engine; implemented in `../models/config-file-directive-evaluator.ts` so this directory never imports `models`. |
| `projection/kind-projector.ts` | `KindProjector` (`kind`, `resourceTemplate(profile)`, `project(entity, context, sink)`, optional `checkSelection(entities, context)`) and `ProjectorRegistry`: the Open/Closed seam `render` consults before its per-kind branches. |
| `projection/output-sink.ts`, `projection/projection-context.ts` | `OutputSink` (`addFile`, `addConfig`, `addNote`) and `ProjectionContext` (`hookProfile`, `harnessName`, `resolvePath`, `outputPath`): what `render` implements, so nothing here imports `render.ts`. |
| `projection/compatibility.ts` | `CompatibilityPolicy`; `StrictCompatibility` (mode, event, effect and selector representability, with every unmet requirement named); `SkipAwareCompatibility` turns `unsupported` into `skipped` for `onUnsupported: skip`. |
| `projection/hook-registration.ts`, `projection/registration-builder.ts`, `projection/runner-locator.ts` | `HookRegistration` (native event, `Matcher`, timeout, command line), `RegistrationBuilder` (one per declared event; selectors resolve through the profile's tool-id mapping) and `RunnerLocator` (`ResourceRunnerLocator`: `node "<resourceRoot>/runner/run.js"`, refusing paths it cannot quote). |
| `projection/hook-emitter.ts` | `HookEmitter` (writes registrations only through the sink), `EmitterLookup` and `EmitterRegistry` (profile `mode` to emitter). `NullEmitter` is the mode `none` emitter. |
| `projection/runner-assets.ts`, `projection/runner-config-builder.ts`, `projection/runner-installer.ts` | `RunnerAssets` (`DirectoryRunnerAssets` reads the compiled `*.js` and `package.json` from `dist/src/runtime`), `RunnerConfigBuilder` (text of `hook.json`: handler, the profile's `input`/`output` mapping data verbatim, profile name as inert data) and `RunnerInstaller` (writes both into `<resourceDirectory>/runner/`; one event per hook). |
| `projection/config-group-emitter.ts`, `projection/generated-file-emitter.ts`, `projection/null-emitter.ts` | The emitters: `ConfigGroupEmitter` (mode `config`, `ConfigOutput` with `merge: 'groups'`), `GeneratedFileEmitter` (mode `file`, template tokens documented in `docs/harness-transforms.md`) and `NullEmitter`. |
| `projection/hook-projector.ts` | `HookProjector`: compatibility, then build, then emit; also `checkSelection`, which refuses an allow hook next to a deny hook on `permission.request` where the profile lacks `denyPrecedence`, and the auto-approve plan note. |
| `index.ts` | Composition root: `createEventCatalog()` (`tool.before`, `tool.after`, `prompt.submit`, `session.start`, `session.end`, `compact.before`, `compact.after`, `turn.end`, `permission.request`, `subagent.start`, `subagent.stop`), `createHookValidator()`, `createHookProjector()`, `createProjectorRegistry()`, `createEmitterRegistry()`, `createRunnerAssets()`. No other file instantiates these classes. |

## Rules for this directory

- No harness names ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)); `tests/harness-agnostic.test.ts` scans `src/`.
- Depend only on `../definitions/` and the shared type files `../types.ts` and `../config-types.ts` (type imports); never import `../lib/` or `../models/` (dependency direction `lib` -> `hooks` -> `definitions`).
- Classes take collaborators through their constructors; no mutable module state.
- A change here updates [../../docs/definitions.md](../../docs/definitions.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and the changelog.

The synthetic integration in `tests/hook-projection.test.ts` exercises installation through the copied runner configuration, including closure-only MCP descriptors and rewrite compatibility.
