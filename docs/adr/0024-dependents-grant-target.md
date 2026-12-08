# ADR-0024: `@dependents` grant target

- **Status:** Accepted
- **Date:** 2026-12-07
- **Authors:** Justin Fischman

---

## Context and Problem Statement

[ADR-0022](0022-skills-and-rules-grant-tools.md) requires `grants.agents` to be `*` or agent names. `workspace-edit` and `workspace-shell` listed seven and fifteen agent names, which couples a skill to catalog actors ([ADR-0008](0008-skills-neutral-actors-own-delegation.md)) and must be edited whenever an agent is added. The agents that need these tools already depend on the skill.

## Decision

1. **Reserved target `@dependents`.** `grants.agents: ['@dependents']` lends the granter's tools to every selected agent that directly depends on the granter. Agent names match `[a-z0-9][a-z0-9-]*`, so `@dependents` cannot clash with a name.
2. **Sole entry.** It cannot be combined with `*` or names; `validateGrants` rejects a mixed list. `except` stays valid only with exactly `['*']`, so it is rejected with `@dependents`.
3. **What counts as direct.** An agent depends directly on a granter when the granter's id is in the agent's `dependencies`, or in the `components` of a bundle the agent lists (bundles nested in bundles included). A skill reached only through another skill or rule does not count, so a grant never flows transitively through procedures. `directDependencyIds` expands any listed item that carries `components` and names no kind.
4. Everything else in ADR-0022 (effective-tool ordering, MCP closure, digests) is unchanged.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Plain word `dependents` | Could clash with an agent named `dependents`. |
| Count the full transitive closure | A skill imported by a skill would widen every agent behind it. |
| Direct `dependencies` only | `software-engineer` would need to list each workspace skill beside `bundle:engineering-kit`. |

## Consequences

- Positive: bundled workspace skills hold no agent names; adding an agent that depends on them is enough.
- Trade-off: an agent must declare the dependency to receive the tools; the schema cannot express the sole-entry rule, so it is a runtime check.

## Implementation Notes

`src/lib/capabilities.ts` (`DEPENDENTS_TARGET`, `directDependencyIds`, `effectiveTools`, `validateGrants`), `src/contracts/common.yaml` (`$defs/grants`), `tests/capabilities.test.ts`.
