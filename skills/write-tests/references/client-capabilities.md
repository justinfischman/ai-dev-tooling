<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: write-tests
description: Writes tests from a test specification — unit, integration, or regression. Reads the implementation and existing test examples to match project test style. Every acceptance criterion maps to a test. Every bug fix gets a regression test that reproduces the exact failure. No skeleton tests, no placeholder asserts.
context: fork
tools:
  - Read
  - Write
  - Edit
```
