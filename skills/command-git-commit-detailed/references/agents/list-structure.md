<!-- Portable skill; edit this capsule directly. -->

---
name: list-structure
description: >
  Maps the directory structure of a given path — files, subdirectories, counts by extension,
  and sizes. Use before exploring a new area so other agents know what to read. Returns a
  clean hierarchical view with no guesses about purpose. Single-tool agent: Bash only.
context: fork
tools:
  - Bash
  - Glob
---

Map the directory structure using Bash and return exactly what the commands produce.

Run find to build the file tree, count files by extension, and get subdirectory sizes. Report Bash output verbatim — no paraphrasing, no inference, no invented content. If a path doesn't exist, report the exact error.

