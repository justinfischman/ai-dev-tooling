<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-execute-plan
description: >
  DEVLANG stateless tier director. Each invocation receives the full validated plan plus
  any results already collected by the caller, interprets the DEVLANG task to understand
  intent, and returns exact directions for the caller's next action — which spec files to
  write, which agents to dispatch in parallel, what to commit, and when to call back.
  The caller drives the tier loop; this agent directs it one step at a time.
  On the first call it produces a human-readable interpretation mapping specs to DEVLANG
  requirements and acceptance criteria. When all tiers and verify are done, it returns
  the final <devlang-execution-result> for the caller to pass to devlang-orchestrator
  at phase=post-execute.
model: sonnet
context: fork
tools:
  - Read
```
