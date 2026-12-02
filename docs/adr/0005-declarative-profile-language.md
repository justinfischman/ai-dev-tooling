# ADR-0005: Declarative harness profile language (directives, `$when` / `$assert`, `{name:arg}` actions)

- **Status:** Accepted; extended by [ADR-0023](0023-generic-render-transforms.md) (profile entry layout, sinks and `schemaVersion: 2`; the directives here are unchanged)
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

A harness profile must say how canonical fields become native fields without adding harness code to
the core ([ADR-0002](0002-harness-agnostic-core.md)). The profile language went through four forms in
five days (2026-10-16 to 2026-10-20):

1. `800253c`: expressions interpreted by a shared typed interpreter, with `mcp.dialect` replaced by `mcp.fields`.
2. `9df8a83`: `$` references, array item templates, constants and **named reusable conversions** (`$convert`).
3. `1eb4d26`: directive maps keyed by `$from`, with `$use` / `$map` and uppercase tool-provided metadata
   (`KIND`, `NAME`, `ID`, `DEPENDENCIES`, `BODY`).
4. `23b327a` and `9d15485`: `$when`, `$assert`, `$into`, `==`, list splicing, and MCP `{env:NAME}` / `{path:rel}`
   actions spelled per profile under `mcp.actions`; `$assert` is evaluated before `$when` so filtered
   entries are still checked.

## Decision

Profiles are data in the directive syntax documented in [../harness-transforms.md](../harness-transforms.md):

- values are literals, interpolated text, `$name.path` references, boolean expressions, plain maps, or
  directive maps (a map containing `$from`);
- directives are `$from`, `$use`, `$map`, `$key`, `$else`, `$unique`, `$default`, `$required`, `$when`, `$assert`, `$into`;
- scope only grows inside a directive;
- runtime values inside canonical strings are written `{name:argument}` (for example `{env:TOKEN}`, `{path:skills/x/run.py}`) and each profile spells
  them natively or declares them unrepresentable (`null`);
- named converters are removed; there are no code hooks in YAML.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Named converters (state after `9df8a83`) | Each new conversion needed a new name in the core; replaced by `23b327a`. |
| Operation-tree expressions (state after `800253c`) | Hard to read; replaced by dollar references in `9df8a83`. |
| A general template or scripting language | Gives profile authors a program to maintain and a trust problem. |
| Per-harness TypeScript | Rejected by ADR-0002. |

## Rationale

A small closed directive set is enough to express every shipped profile (verified by byte-identical golden
output across the rework: `1eb4d26`, `23b327a`) while remaining checkable. Unsupported cases raise an error
(unmapped key without `$else`, unrepresentable action) or an advisory note rather than silent loss.

## Consequences

### Positive

- Profile authors read and review mappings as data.
- Advisory fields are derived automatically (`485fcb8`): a field a contract marks as natively mappable that a profile never references is reported as advisory.

### Negative / Accepted Trade-offs

- Repeated conversions that cannot yet be written with directives must become generic TypeScript functions.
- `800253c`, `9df8a83` were breaking for profile authors; collections cannot supply profiles, so only this repository was affected.

### Mitigations

- Golden tests ([ADR-0011](0011-golden-output-and-isolated-tests.md)) show any output change.

## Implementation Notes

`src/models/config-file.ts` (`DIRECTIVE_KEYS`, evaluation order), `src/models/config-file-template.ts`,
`src/lib/actions.ts`, `src/lib/harness.ts`. This ADR supersedes no earlier ADR; the named converters it
replaced predate the ADR log.
