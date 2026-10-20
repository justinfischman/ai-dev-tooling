# ADR-0009: Strict TypeScript only; no untyped JavaScript implementations

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Before `47197ce` (2026-10-16) the installer and capsule helpers were JavaScript, and the repository
carried a legacy archive, duplicate examples and per-capsule MCP installers.
`project.devlang` states that the solution "is only done in TypeScript".
`plans/typescript-migration-plan.md` records the conversion.

## Decision

- All runtime, CLI, build, check and test code is TypeScript compiled with `"strict": true` (`tsconfig.json`).
- Do not add untyped JavaScript implementations alongside it.
- Helper programs owned by bundled packages are TypeScript; the build compiles them and copies the portable JavaScript
  next to their sources (`scripts/build-assets.ts`), so consumers need Node.js 20+ and no TypeScript.
- `tsc` does not delete outputs of removed sources; the build removes orphan emitted files so stale code is never shipped.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Keep JavaScript with JSDoc types | Weaker enforcement; two languages to maintain. |
| Ship TypeScript sources and require a loader | Imposes a toolchain on users. |
| Python or shell helpers | Some bundled MCP packages still use them (for example the devlang server), but the repository's own tooling does not. |

## Rationale

The definitions, contracts and profile engine are structural data transformations where compiler
enforcement catches shape errors early, and a single language lowers the cost of review.

## Consequences

### Positive

- Contract-shaped data is type-checked at compile time; published code is plain Node.js.

### Negative / Accepted Trade-offs

- Compiled helper `.js` files appear next to their sources in `bundled/` after a build.
- Non-TypeScript helpers inside third-party-style bundled packages are not covered by this ADR.

### Mitigations

- `npm run check` runs `tsc --noEmit` and the package check.

## Implementation Notes

`package.json` scripts (`build`, `check`, `test`), `tsconfig.json`, `scripts/build-assets.ts`.
