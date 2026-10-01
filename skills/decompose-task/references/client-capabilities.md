<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: decompose-task
description: Breaks a complex task into an ordered list of atomic, unambiguous implementation steps. Each step names exactly one file and one action. Use before implementing any task touching 2+ files or introducing a new pattern — produces the step list that orchestrators execute. Output is steps only, no prose.
context: fork
tools:
  - Read
```
