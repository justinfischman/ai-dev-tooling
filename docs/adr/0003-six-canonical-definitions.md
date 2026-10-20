# ADR-0003: Six canonical definitions, each with a YAML entrypoint, TypeScript interface and contract

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

The first TypeScript rebuild (`47197ce`, 2026-10-16) stored every item as a generic source record.
That could not validate the very different shapes of agents, skills, rules, MCP servers, plugins and
commands, and it allowed key names to leak harness conventions into the source. Commit `fdbcf50`
replaced it and `0f1b081` promoted the remaining annotation-style structures (agent requirements,
permissions, invocation policy, UI metadata, MCP scopes) into typed fields.

## Decision

There are exactly six canonical kinds: agent, skill, rule, mcp, plugin and command. Each:

- owns a package directory (`agents/`, `skills/`, `rules/`, `mcp/`, `plugins/`, `commands/`; see `kindFolder` in `src/types.ts`);
- has one entrypoint, `AGENT.yaml`, `SKILL.yaml`, `RULE.yaml`, `MCP.yaml`, `PLUGIN.yaml` or `COMMAND.yaml`;
- has a separate TypeScript interface in `src/definitions/`;
- has a machine-readable contract in `src/contracts/<kind>.yaml` holding two independent structures:
  `layout` (required entrypoint, optional resource folders and files) and `definition` (JSON Schema for the document).

Loading, scaffolding (`create`), `describe` and installed-snapshot validation are all driven by the
contract. Fields that matter operationally are typed fields, not an annotation bag. Resources live only in folders the owning
contract allows. Source packages may not use generic `tool.yaml`, Markdown entrypoints or MCP JSON.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| One generic record with a `kind` field | The state before `fdbcf50`; no kind-specific validation, hides required structure. |
| Markdown with frontmatter as the source | Harness-native; not one canonical format; ambiguous parsing of structured fields. |
| TypeScript interfaces only, no YAML contracts | Not usable by non-TypeScript tooling or `describe`; schema could drift from loader behavior. |

## Rationale

Distinct interfaces and contracts make invalid packages fail at load time with a clear message, and one
contract serves validation, scaffolding and introspection so they cannot disagree.

## Consequences

### Positive

- `ai-dev-tooling describe <kind>` reports the exact schema and layout.
- A new field is added in one contract and one interface.

### Negative / Accepted Trade-offs

- `fdbcf50` and `0f1b081` were breaking: installation state moved to schema 2, then 3, and older artifact
  directories need a fresh root.
- Adding a seventh kind touches types, contracts, loader and profiles (see [ADR-0012](0012-hooks-as-seventh-kind.md)).

### Mitigations

- State schema mismatches are rejected rather than half-read (`src/lib/installation.ts`, `schemaVersion !== 3`).

## Implementation Notes

`src/types.ts` (`KINDS`), `src/definitions/`, `src/contracts/`, `src/lib/contracts.ts`, `src/lib/source.ts`.
Field-level documentation is in [../definitions.md](../definitions.md).
