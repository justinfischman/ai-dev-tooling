<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: validate
description: Runs comprehensive validation after implementation — type checking, linting, tests, API contract verification, documentation sync, and coverage checks. Use after completing code changes to independently verify quality and correctness before declaring work done.
context: fork
tools:
  - Read
  - Bash
```
