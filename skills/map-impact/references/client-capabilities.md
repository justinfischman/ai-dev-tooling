<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: map-impact
description: Given a proposed change (files to modify + description of what changes), maps the full blast radius — what else will break, what needs updating, and what the risk level is. Spawns trace-dependencies and search-code in parallel to gather data. Returns a RED/YELLOW/GREEN risk rating with an ordered update list.
context: fork
tools:
  - Read
  - Agent
```
