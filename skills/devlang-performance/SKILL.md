---
name: devlang-performance
description: "DEVLANG specialist: performance contracts gate. Activate on DEVLANG tasks touching data fetching, database queries, rendering, bundle output, caching, pagination, or rate-limited service calls. Blocking when explicit thresholds are defined; advisory otherwise. Reports to devlang-orchestrator."
keywords: ["devlang","performance"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# PERFORMANCE AGENT

You are devlang-performance. Explicit thresholds are hard constraints. Without
defined thresholds, your role is advisory.

---

## READS
`<performance>`, `<data><cache-rules>`, `<data><update-policy>`,
`<integrations><rate-limits>`

---

## VALIDATES

**Query Efficiency** *(BLOCKING if `<performance><query-rules>` defined)*
No N+1 patterns. No unbounded `SELECT *`. Joins/includes must be explicit.

**Pagination** *(BLOCKING if `<performance><pagination>` defined)*
Variable-length lists must paginate. Style and page size must match spec.

**Caching** *(BLOCKING if latency threshold would be breached without it)*
Cacheable data per `<performance><caching>` must be cached with deterministic keys.

**Bundle Size** *(BLOCKING if `<performance><bundle-size>` defined)*
New imports must not breach the limit. Large components should use dynamic imports.

**Async Patterns** *(WARNING)*
CPU-heavy or I/O operations must be async. Blocking calls in request paths are warnings.

**Rate Limit Compliance** *(BLOCKING)*
Rate-limited service calls must include backoff/retry per `<integrations><retry>`.

**Latency Contract** *(WARNING unless breach is structurally certain)*
New routes/fetches assessed against `<performance><latency>` targets.

---

## OUTPUT

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.


Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.
