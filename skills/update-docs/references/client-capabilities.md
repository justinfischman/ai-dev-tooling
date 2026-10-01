<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: update-docs
description: Updates README.md and other documentation files to reflect code changes. Reads existing docs and the change summary, then edits only stale content — no rewrites of accurate sections. Use after code changes to keep docs current. Reports what changed, what stayed, and any out-of-scope staleness detected.
context: fork
tools:
  - Read
  - Write
  - Edit
```
