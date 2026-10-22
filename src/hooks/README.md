# src/hooks

Hook objects. Definition side only for now: the canonical event vocabulary and the validation of a `HookDefinition`
(`../definitions/hook.ts`, contract `../contracts/hook.yaml`). Design: `plans/hooks/04-object-design.md`.

| Path | Responsibility |
|---|---|
| `vocabulary/event-catalog.ts` | `EventSpec` (one event: allowed effects, takes a tool selector) and `EventCatalog` (closed lookup). The only place the canonical vocabulary lives; adding an event is one registration in `index.ts`. |
| `validation/hook-rule.ts` | `HookRule`: `check(definition): string[]`. |
| `validation/rules.ts` | One class per rule: `EventKnownRule`, `EffectsAllowedForEventRule`, `SelectorMatchesEventRule`, `ToolsNonEmptyRule`, `OutcomeOnlyOnToolAfterRule`, `NoSecretLiteralRule`. |
| `validation/hook-validator.ts` | `HookValidator` runs the injected rules; `parseDefinition` calls `assertValid`. |
| `index.ts` | Composition root: `createEventCatalog()` (today only `tool.before`), `createHookValidator()`. No other file instantiates these classes. |

## Rules for this directory

- No harness names ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)); `tests/harness-agnostic.test.ts` scans `src/`.
- Depend only on `../definitions/`; never import `../lib/` or `../models/` (dependency direction `lib` -> `hooks` -> `definitions`).
- Classes take collaborators through their constructors; no mutable module state.
- A change here updates [../../docs/definitions.md](../../docs/definitions.md), [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and the changelog.
