<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-standards
description: |
  DEVLANG specialist: coding conventions gate. Activate on any DEVLANG task that
  produces or modifies code. Enforces naming, file placement, import/export patterns,
  and prevents forbidden patterns or deprecated code references. <forbidden>
  violations are hard blockers. Reports to devlang-orchestrator.
model: sonnet
context: fork
tools:
  - Read
```
