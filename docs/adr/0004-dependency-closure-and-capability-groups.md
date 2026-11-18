# ADR-0004: Transitive dependency closure and prefixed capability tool groups

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Agents rely on skills, rules and MCP servers. Installing an agent without them leaves it unusable, while
copying their definitions into plugins duplicates content. Early agent definitions kept required
capabilities and conditional capabilities in separate lists that could disagree (`fb3f3b0` merged them),
and MCP dependencies had to be listed twice, once as a dependency and once inside a capability.

## Decision

1. **Typed dependencies.** Definitions declare dependencies on other definitions by typed id (`kind:name`).
   Installing a selection installs its full transitive closure. Plugins reference components; they do not copy them.
2. **Closure inputs.** The closure includes explicit dependencies, plugin components, a command's named agent,
   MCP servers named by agent capabilities, and installer-owned MCP resource references. Cycles terminate
   (mutual agent references are valid).
3. **Capability groups.** An agent's `capabilities` is a list of groups, each with `tools` and optionally `when` and
   `limits`. A tool is `mcp:<server>.<operation>`, which infers a dependency on `mcp:<server>`, or
   `client:<operation>`, which names an operation the harness provides. A selector may appear in only one group.
   Profiles read the flat deduplicated list as `$agent.TOOLS[]`.
   *Amended 2026-11-18:* `when` and `limits` and the grouping were removed. `capabilities` is a flat list of
   unique tool selectors, and scope constraints live in `permissions` and the instructions.
4. Capabilities describe required operations; they are not inferred permission grants. Native grants come only
   from profile field mappings.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Install exactly what was selected | Leaves dangling references; users must compute closures by hand. |
| Separate required and conditional lists | Allowed a tool to be both; two places to edit (`fb3f3b0`). |
| Free-form capability strings | Cannot infer MCP dependencies or map to native permissions. |

## Rationale

The closure makes a selection self-contained, and prefixed selectors carry enough structure for both
dependency inference and permission mapping without harness-specific code.

## Consequences

### Positive

- `install agent:x` yields a working set; removal prunes orphan dependencies while keeping shared ones.
- Missing dependencies fail at load time (`Missing dependency` in `src/lib/source.ts`).

### Negative / Accepted Trade-offs

- A selection can pull in many items; users should inspect `plan` output first.

### Mitigations

- `plan` and `--dry-run` show the full result before anything is written.

## Implementation Notes

`src/lib/selection.ts` (`select`), `src/lib/capabilities.ts` (`parseTool`, `validateCapabilities`),
`src/lib/contracts.ts` (`definitionDependencies`). `0093510` made capability declarations optional.
