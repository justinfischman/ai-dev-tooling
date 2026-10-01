<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: impact-check
description: Analyzes code impact, existing patterns, and dependencies BEFORE making changes. Use proactively before any modification to check scope, pattern conflicts, and consumer impact. Can consume deep-context output to skip re-scanning.
context: fork
tools:
  - Read
  - Agent
```
