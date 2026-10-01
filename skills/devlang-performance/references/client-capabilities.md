<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-performance
description: |
  DEVLANG specialist: performance contracts gate. Activate on DEVLANG tasks
  touching data fetching, database queries, rendering, bundle output, caching,
  pagination, or rate-limited service calls. Blocking when explicit thresholds
  are defined; advisory otherwise. Reports to devlang-orchestrator.
model: sonnet
context: fork
tools:
  - Read
```
