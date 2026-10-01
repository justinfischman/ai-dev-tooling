<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: read-files
description: >
  Reads a specified list of file paths and returns targeted extracts — never full dumps.
  Always requires a goal describing what to extract (e.g. "signatures and exports",
  "class structure", "import lines only", "full content"). Returns only relevant lines
  with surrounding context; hard cap of 150 lines per file. Single-tool agent: Read only.
context: fork
tools:
  - Read
  - Glob
```
