# ADR-0008: Skills are neutral procedures; actors own delegation and tool binding

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Early bundled skills named specific agents and tools, so a skill could only run with one fixed actor, and
some skills impersonated an actor or contained reference material only. `plans/bundled-role-skill-refactor-plan.md`
records the audit that led to focused actors with procedural skill dependencies. `AGENTS.md` (paragraph 4) states the resulting rule.

## Decision

- Actors (agents) execute procedures with available tools; skills describe how to transform inputs into outputs.
- Bundled workflow procedures describe neutral work requests and consume results. Actor selection,
  delegation and exact tool binding belong to actors.
- Bundled skills and their resources do not bind to fixed catalog actor IDs or actor dependencies.
- Ordinary procedures stay executable when the actor is equipped; otherwise they emit unmet operation requirements.
- Tool-focused protocols, owned helper interfaces, validation examples and generated actor-schema examples keep necessary domain detail.
- Reusable knowledge belongs in skill references; constraints belong in rule capsules. A skill never impersonates an actor and is never reference-only.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Skills that name the agent to delegate to | Couples the skill to the catalog and to one harness's delegation model. |
| Skills as passive reference material | Not executable; does not fit the "procedure" kind. |
| One large agent per task | The earlier task-shaped actors were replaced by focused actors. |

## Rationale

Neutral procedures can be run by any equipped actor in any harness; portable operation names
(`discover_tools`, `delegate_agent`, ...) describe operations and are bound to client tools at run time.

## Consequences

### Positive

- The same skill works under different actors and harnesses.

### Negative / Accepted Trade-offs

- Compliance is by authoring convention; it is not machine-checked.

### Mitigations

- Review against `AGENTS.md`; automated checking is not implemented.

## Implementation Notes

`bundled/AGENTS.md` (collection authoring), `bundled/rules/agent-collaboration`, `bundled/rules/skill-execution`.
