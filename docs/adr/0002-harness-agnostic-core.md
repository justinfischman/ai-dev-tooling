# ADR-0002: Harness-agnostic core; harness knowledge only in profile YAML

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

The purpose of the repository is one collection of agent tooling usable by Codex, Claude Code,
OpenCode and later harnesses (`project.devlang`, requirements). Each harness differs in file
locations, frontmatter keys, configuration formats and transcript layouts. If the TypeScript core
branches on harness names, every new harness or field requires code changes and the collection stops
being generic (`AGENTS.md`, first paragraph).

## Decision

The code under `src/` contains no harness-specific logic. All harness knowledge is data in
`src/harnesses/<name>.yaml`, validated by the single schema `src/contracts/harness.yaml`. A new
behavior is either:

1. a canonical typed field in a definition that each profile may map or ignore, or
2. a profile field that the core reads generically.

The same rule applies to documentation: examples outside profile documentation do not hard-wire one
harness.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| One adapter module per harness in TypeScript | Fast to write the first time; each new harness or field touches code, and adapters drift apart. |
| Per-harness canonical formats | Contradicts the single-collection goal and forces authors to maintain copies. |
| Profiles that embed code | Would turn YAML into a second programming surface; see [ADR-0005](0005-declarative-profile-language.md). |

## Rationale

Data-only profiles let a harness be added without changing the renderer, installer or CLI, and one
schema keeps every profile checkable by the same validator. Byte-for-byte golden tests per profile
([ADR-0011](0011-golden-output-and-isolated-tests.md)) catch an engine change that affects any one of
them.

## Consequences

### Positive

- Adding a harness is adding one YAML file satisfying `contracts/harness.yaml`.
- Generic features (scopes, usage reports, advisory notes) work for any profile that describes them.

### Negative / Accepted Trade-offs

- Anything a profile cannot express yet needs a new generic capability in the core, not a quick special case.

### Mitigations

- The profile language ([ADR-0005](0005-declarative-profile-language.md)) is extended generically when a gap appears.

## Implementation Notes

Verified on 2026-10-20 with `grep -rniE "claude|codex|opencode" src --include=*.ts`. Remaining
harness-named references in code, which are deviations from this decision and are not yet fixed:

- `src/cli.ts:109` defaults `--harness` to `codex`; the help text at `src/cli.ts:34` and `:38` names
  the three harnesses and the Codex default.
- `src/lib/contracts.ts:119` rejects annotation metadata keys that start with `opencode/` or `claude-code/`.

They should be replaced by profile- or collection-derived behavior; that is a code change outside
this ADR. Profile fields that name paths (for example `scopes.global.root` in
`src/harnesses/opencode.yaml`) are the intended place for such knowledge.
