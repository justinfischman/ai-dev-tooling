# ADR-0022: Skills and rules grant tools to installed agents

- **Status:** Accepted
- **Date:** 2026-11-18
- **Authors:** Justin Fischman

---

## Context and Problem Statement

A skill that drives an MCP server (for example a cache or search skill) needs every agent that loads it to hold the server's
tools, but only an agent's own `capabilities` listed tools (`src/lib/capabilities.ts`). Each agent had to repeat the tool
list, and the skill could not bring its server into the closure by itself. Skills must stay neutral about who runs them
([ADR-0008](0008-skills-neutral-actors-own-delegation.md)), so the skill cannot name catalog actors.

## Decision

1. **Shared `grants` field** on skills and rules: `grants: {tools, agents}`. One `Grants` type (`src/definitions/base.ts`)
   and one `$defs/grants` (`src/contracts/common.yaml`) serve both kinds.
2. **`agents` is explicit.** `agents` is `*` (every selected agent) or agent names, and is required whenever `tools` is set.
   There is no implicit "all": widening an agent's permissions must be written down.
3. **Effective tools are computed from the selection.** An agent receives its own `capabilities`, then the tools lent by
   each selected granter (sorted by id), each tool once (`effectiveTools`). Unselected names in `agents` are ignored.
4. **Granted MCP tools join the closure.** `definitionDependencies` adds `mcp:<server>` for each granted MCP tool.
5. **No digest hashing.** Effective tools are not hashed into the agent's item digest or installation state. The granter's
   own digest changes with its grants, so update detection flags it, and a full re-render changes the agent's output digest.
6. (Amended by [ADR-0024](0024-dependents-grant-target.md): `agents` may also be `@dependents`.) **`except` narrows a `*` grant.** Optional `except: [agent names]`, valid only with `agents: ['*']`, keeps named agents from receiving the granter's tools (for example a read-only librarian that must not receive a write tool). Grants have no per-tool targets.
7. **The `agents` requirement is enforced at runtime.** The contract validator (`validateContractData`) has no
   `dependentRequired`, so `validateGrants` checks it and the `except` rule, plus selector syntax and duplicates, when a definition is parsed.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Agents list every tool themselves | Duplicates the list per agent; the skill cannot pull its MCP server in. |
| `agents` defaults to all | A skill would silently widen every agent's permissions. |
| Hash effective tools into the agent digest | The digest is checked against the stored snapshot, so it would fail as "modified"; the granter digest already carries the change. |
| Per-tool agent targets | Heavier shape; `except` covers the need to withhold a granter's tools from an agent. |
| Add `dependentRequired` to the validator | Larger generic change for one rule; a runtime check is enough. |

## Rationale

Skills and rules are the units that know which tools a procedure needs; the agent stays the unit that is installed. Making
the target explicit keeps permissions reviewable, and computing from the selection keeps skills actor-neutral.

## Consequences

### Positive

- One declaration per granter; the MCP server installs with it.
- Rules and skills behave identically.

### Negative / Accepted Trade-offs

- An agent's tools depend on what else is selected, so the same agent can render differently in different selections.
- The `agents` requirement is not visible in the JSON schema.

### Mitigations

- Unmapped-tool notes cover granted tools too, and `docs/definitions.md` states the ordering rule.

## Implementation Notes

`src/lib/capabilities.ts` (`grantsOf`, `validateGrants`, `grantedTools`, `effectiveTools`), `src/lib/contracts.ts`
(validation, dependencies), `src/lib/render.ts` and `src/models/harness*.ts` (threaded into `$agent.TOOLS[]`),
`tests/skill-grants.test.ts`.
