<!-- Portable skill; edit this capsule directly. -->

# Step 2: Identify Relevant Notes by Tags

Grep for notes matching the current task domain:
```bash
grep -r "tags:.*<domain-keyword>" _notes/
```

Common tag prefixes:
| Prefix | Purpose |
|---|---|
| `scope/` | Framework vs project scope |
| `layer/` | Architecture layer |
| `resource/` | Infra resource type |
| `pattern/` | Cross-cutting pattern |
| `task/` | Task-oriented (create, debug, deploy) |
| `entity/` | Domain object |
