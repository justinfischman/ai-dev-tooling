# src/hooks

Hook objects. Definition side (the canonical event vocabulary and the validation of a `HookDefinition`,
`../definitions/hook.ts`, contract `../contracts/hook.yaml`) and the profile side (a read-only view of a harness's
`hooks` block). Projection, emitters and the runner come in later steps. Design: `plans/hooks/04-object-design.md`.

| Path | Responsibility |
|---|---|
| `vocabulary/event-catalog.ts` | `EventSpec` (one event: allowed effects, takes a tool selector) and `EventCatalog` (closed lookup). The only place the canonical vocabulary lives; adding an event is one registration in `index.ts`. |
| `validation/hook-rule.ts` | `HookRule`: `check(definition): string[]`. |
| `validation/rules.ts` | One class per rule: `EventKnownRule`, `EffectsAllowedForEventRule`, `SelectorMatchesEventRule`, `ToolsNonEmptyRule`, `OutcomeOnlyOnToolAfterRule`, `NoSecretLiteralRule`. |
| `validation/hook-validator.ts` | `HookValidator` runs the injected rules; `parseDefinition` calls `assertValid`. |
| `profile/hook-profile.ts` | `HookProfile`: `mode()`, `resourcePath()`, `notes()`, `binding(event)` (undefined when unsupported), `eventNames()`, `config()`, `file()`. Built by `Harness` from the parsed `hooks` block. |
| `profile/event-binding.ts` | `EventBinding`: native name, `supports(effect)`, `selectorMapper()`, `input()`/`output()`/`snippet()` templates. |
| `profile/selector-mapper.ts`, `profile/matcher.ts` | `SelectorMapper.matcherFor(selector)` returns a `Matcher` (`isAll()`, `text()`) by evaluating the profile's directive template; `profile/tool-ref.ts` gives templates the `$selector`/`$server`/`$operation` view of each tool. |
| `profile/directive-evaluator.ts` | `DirectiveEvaluator`: the narrow interface to the template engine; implemented in `../models/config-file-directive-evaluator.ts` so this directory never imports `models`. |
| `index.ts` | Composition root: `createEventCatalog()` (today only `tool.before`), `createHookValidator()`. No other file instantiates these classes. |

## Rules for this directory

- No harness names ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)); `tests/harness-agnostic.test.ts` scans `src/`.
- Depend only on `../definitions/` and the shared type files `../types.ts` and `../config-types.ts` (type imports); never import `../lib/` or `../models/` (dependency direction `lib` -> `hooks` -> `definitions`).
- Classes take collaborators through their constructors; no mutable module state.
- A change here updates [../../docs/definitions.md](../../docs/definitions.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and the changelog.
