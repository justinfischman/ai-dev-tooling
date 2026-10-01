<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-task
description: |
  DEVLANG specialist: task decomposition and sequencing. Activate when a DEVLANG
  <task> contains multiple unrelated concerns, a <feature> with multiple
  <requirements> or <sub-feature> items, or any <depends-on> relationships.
  Produces an ordered list of atomic steps for devlang-orchestrator to execute.
  Simple single-concern tasks pass through without decomposition.
model: sonnet
context: fork
tools:
  - Read
```
