<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: execute-plan
description: |
  Execution orchestrator — sits between planning and writing. Reads a validated
  implementation plan, groups steps into parallel dependency tiers, and dispatches
  write-code, write-tests, update-docs, and manage-packages agents in simultaneous
  batches per tier. Never writes code itself. Call this after analyze-and-plan
  returns a plan; it owns all execution coordination so orchestrate-change does not
  need to route individual steps.
context: fork
tools:
  - Read
  - Write
  - Edit
  - Bash
  - Agent
```
