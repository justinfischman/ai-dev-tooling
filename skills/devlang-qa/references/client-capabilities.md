<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-qa
description: |
  DEVLANG specialist: test coverage gate. Activate on any DEVLANG task containing
  <feature>, <bug>, <change>, or <refactor>. Ensures required test types exist,
  coverage thresholds are met, every acceptance criterion has a test, and every
  bug fix has a regression test. Reports to devlang-orchestrator.
model: sonnet
context: fork
tools:
  - Read
```
