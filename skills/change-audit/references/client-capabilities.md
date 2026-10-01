<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: change-audit
description: Performs end-to-end post-change audit — maps changed files to docs/tests, reads them, identifies stale references, updates docs and tests, and runs tests. Delegate here at the end of any session with code changes for a complete audit.
model: haiku
context: fork
tools:
  - Read
  - Bash
  - Write
  - Edit
  - Agent
```
