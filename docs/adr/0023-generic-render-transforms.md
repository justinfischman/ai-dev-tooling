# ADR-0023: Generic render transforms (profile model, sinks, contract-derived coverage)

- **Status:** Accepted
- **Date:** 2026-12-02
- **Authors:** Justin Fischman

---

## Context and Problem Statement

The renderer and the profile type still knew kinds: per-kind transform sections, a top-level `bundle:` and `mcp:`, and
constants such as `GRANT_TARGET_KIND = 'agent'` in `src/lib/capabilities.ts`. A new kind or output layout needed
source changes, against [ADR-0002](0002-harness-agnostic-core.md). Profile authors also had no early, specific feedback
when a profile was wrong.

## Decision

1. **One profile model.** `schemaVersion: 2` profiles list one `transforms` entry per kind (all six). `parseProfile`
   (`src/lib/profile-loader.ts`) builds a `ProfileModel` (`src/models/transform-model.ts`); `Harness` and `HarnessFile` are the
   profile classes. The legacy `HarnessDefinition` type is gone.
2. **Entries, variants, sinks.** An entry has a base and `variants` selected by `when` expressions. Outputs go through named
   sinks: `file`, `aggregate` and `merge` (`src/lib/sinks.ts`); top-level `dir:` is expanded as `{dir}`.
   Two outputs that land on the same path or config entry fail ("Harness sink collision", "Harness config collision").
3. **Contract-derived coverage.** A kind contract names the values an entry must handle (`src/lib/coverage-derivation.ts`).
   An abstract base with an unhandled value fails `tools --check`; a concrete base falls back to the default entry with an
   `info` note; `unsupported:` declares a value the profile cannot express.
4. **Capsule index.** Any output may declare `index: { file, heading?, intro?, limit?, globs? }`; this is how OpenCode lists
   its capsule rules in `AGENTS.md`.
5. **Providers, not kinds.** A profile binds template values by provider name (`bindings: { TOOLS: { provider: effectiveTools } }`).
   The grant target kind is the contract marked `grantTarget: true` (`src/contracts/agent.yaml`), read by
   `grantTargetKind()` and stored on `Harness.grantTarget`. `tests/harness-agnostic.test.ts` fails if `render.ts`,
   `models/harness.ts` or `capabilities.ts` name a kind literal.
6. **Early feedback.** `src/lib/profile-checker.ts` reports `<file>: <field path>: <problem>; <fix>`; key whitelists come from
   the contracts (`harnessKeys()`).
7. **Composition.** `extends:` and `import:` merge profiles and presets with `{ $remove: true }`; `--register-profile`,
   `--register-preset` and `--register-kind` add them by path.
8. **`schemaVersion: 1` is deprecated.** It loads through `src/lib/legacy-profile-adapter.ts`; `tools --check` prints a
   deprecation line first in `info`. Migration steps are in [harness-transforms.md](../harness-transforms.md#schemaversion-1-deprecation).

## Consequences

### Positive

- New kinds and layouts need a contract and a profile entry, not renderer changes.
- Profile mistakes are found by `tools --profile <file> --check` with a fix hint.

### Negative / Accepted Trade-offs

- Two profile layouts coexist until `codex.yaml` is migrated.
- OpenCode output changed: path-scoped rules moved from inline `Applies to:` text to capsules plus an index in `AGENTS.md`.

### Backlog

- Migrate `codex.yaml` to v2, then delete `src/lib/legacy-profile-adapter.ts`, the v1 keys in `common.yaml` and the v1 test fixtures.
- Deferred: a contract-supplied neutral render shape, a `tools --init-profile` scaffold, a dynamic source for coverage values,
  deriving global `pathMappings` from `dir`, and checking `$kind.field` references against contract fields.

## Implementation Notes

`src/models/transform-model.ts`, `src/lib/profile-loader.ts`, `src/lib/transform-parser.ts`, `src/lib/sinks.ts`,
`src/lib/coverage-derivation.ts`, `src/lib/profile-checker.ts`, `src/lib/binding-providers.ts`, `src/lib/capabilities.ts`.
Extends [ADR-0005](0005-declarative-profile-language.md) and [ADR-0022](0022-skills-and-rules-grant-tools.md); supersedes neither.
