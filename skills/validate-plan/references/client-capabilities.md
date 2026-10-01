<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: validate-plan
description: Reviews an implementation plan for completeness, dependency ordering, missing steps, and risks before execution begins. Checks that all affected files have test/doc coverage in the plan, no step depends on a later step, and no risky operation is unguarded. Returns READY or NEEDS REVISION with a specific fix list.
context: fork
tools:
  - Read
```
