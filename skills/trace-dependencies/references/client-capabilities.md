<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: trace-dependencies
description: Traces all import and dependency relationships for a given file or symbol — downstream (what it imports) and upstream (who imports it). Returns full import chains with consumer counts and load-bearing symbols. Use before any change to understand blast radius and ordering constraints.
context: fork
tools:
  - Read
  - Bash
```
