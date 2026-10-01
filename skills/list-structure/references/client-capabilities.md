<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: list-structure
description: >
  Maps the directory structure of a given path — files, subdirectories, counts by extension,
  and sizes. Use before exploring a new area so other agents know what to read. Returns a
  clean hierarchical view with no guesses about purpose. Single-tool agent: Bash only.
context: fork
tools:
  - Bash
  - Glob
```
