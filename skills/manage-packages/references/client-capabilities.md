<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: manage-packages
description: Adds, removes, updates, or audits package dependencies in npm/yarn/pnpm/pip/poetry/uv projects. Checks for version conflicts, peer dependency issues, existing consumers, and security advisories before modifying any manifest. Halts on unsafe removals. Use for all dependency lifecycle operations.
context: fork
tools:
  - Read
  - Bash
  - Write
  - Edit
```
