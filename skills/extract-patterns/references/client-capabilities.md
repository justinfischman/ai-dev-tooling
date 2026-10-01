<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: extract-patterns
description: Reads example files or a directory and extracts the coding conventions in use — naming, file structure, import ordering, error handling, logging, class shape, type patterns, and test style. Use before writing new code to know exactly what conventions to follow. Returns observed patterns with file:line evidence, never invented rules.
context: fork
tools:
  - Read
  - Bash
```
