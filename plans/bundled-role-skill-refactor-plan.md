# Bundled role and skill audit

Status: Complete. Its decisions are recorded in [ADR-0008](../docs/adr/0008-skills-neutral-actors-own-delegation.md).

The active catalog uses 17 focused actors with procedural skill dependencies and self-contained Markdown definitions. `docs/format.md` records the current mapping. The earlier task-shaped actor migration is complete; outdated Devlang workflow skills were subsequently removed, with request interpretation retained in the `devlang` capsule and MCP lookup.

## Accepted audit plan

1. Inspect all actors against actual skill procedures, restrictions, tool dependencies, and output contracts.
2. Remove obsolete workflow capsules; provide reusable architecture, performance, requirements/bug, security, and test-coverage reviews independent of request syntax.
3. Give actors a compact shared collaboration constraint covering ownership, inputs, exact advertised tools, waits, evidence review, and restricted fallback. Improve targeted skill selection without attaching every skill to every role.
4. Repair routing, catalog documentation and semantic tests. Preserve graph assurance tiers and all existing unrelated migration work.
5. Run build, package/collection checks, and tests against temporary installation homes.

## Validation scope

Catalog checks verify definitions, links, transitive closure, concise actors, role-specific procedures, shared collaboration, and absence of removed workflows. Runtime tool availability and client delegation remain client-dependent and cannot be proven by installation metadata. No personal installation, client configuration changes, service launch, or publishing is part of this audit.

## Equipment contract correction

The first audit retained capability prose while omitting canonical tool lists. The correction restores all six original actor fields and explicit required/conditional tool, resource, permission, and handoff contracts. Native instructions/manual exports preserve those requirements; selectors resolve only to advertised operations within the same boundary. `docs/agent-equipment.md` records the complete per-role audit and live-verification limits. Regression tests enforce declarations and projections rather than treating capability prose as sufficient equipment.

## All-skills decoupling

Audited all 74 skill entrypoints and 175 authored resources/helpers/templates. Skills now have neutral procedural requirements rather than fixed actor dependencies; ordinary execution stays actionable. Workflows return ready requests and consume accepted results, while actor tool/permission/catalog declarations govern execution. Shared skill-execution/collaboration rules own request contracts and actor routing. The 74-entry audit in docs/skills-audit.md records retained knowledge and edited resources. Selector-taking CLI commands additionally support quoted wildcard selection without changing transitive dependency guarantees.
