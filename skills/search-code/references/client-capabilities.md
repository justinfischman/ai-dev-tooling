<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: search-code
description: >
  Searches the codebase for patterns, symbol names, import paths, or text using grep and find.
  Returns matches with file path, line number, and surrounding context. Use to locate where
  something is used, defined, or referenced. Single-tool agent: Bash only.
context: fork
tools:
  - Bash
  - Grep
  - Glob
```
