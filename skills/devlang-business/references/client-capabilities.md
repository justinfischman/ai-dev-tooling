<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: devlang-business
description: |
  DEVLANG specialist: enforces business requirements, acceptance criteria, and
  scope boundaries. Activate when processing any DEVLANG input containing
  <feature>, <requirements>, <acceptance-criteria>, <constraints type="business">,
  or <out-of-scope>. Reports violations and warnings to devlang-orchestrator.
model: sonnet
context: fork
tools:
  - Read
```
