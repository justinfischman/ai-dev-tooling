## Phase 6: Validation and Report

Before delivering, verify:

### Generated guidance capsule completeness
- [ ] Every major module appears in the Module Map
- [ ] Technology stack is complete with versions
- [ ] Wiring Decision Table covers the 10 most common tasks
- [ ] Existing Utilities inventory is exhaustive for non-trivial projects
- [ ] Critical Rules reflect actual project conventions, not generic advice
- [ ] Common Patterns include real file paths and code snippets

### Rule capsule quality
- [ ] Each rule references real patterns from the codebase
- [ ] Rules declare reused canonical dependencies instead of duplicating them
- [ ] Rules are actionable

### Definition integrity
- [ ] Actor imports the generated procedural skill and rules.
- [ ] The skill has a valid input schema, steps, and concrete output.
- [ ] Rules have keywords and no input schema.
- [ ] Every dependency and local link resolves in the authorized collection.
- [ ] Native client configuration and personal installations were not changed implicitly.

### Report

End with a summary:

```
PROJECT CONFIGURATION GENERATED
================================
Project: {name}
Type: {frontend | backend | full-stack | library | monorepo | CLI}
Languages: {list}
Frameworks: {list}

Files created:
- agents/{name}-advisor.md (concise actor importing guidance and rules)
- skills/{name}-guidance/SKILL.md (procedure with input schema and expected output)
- skills/{name}-guidance/references/project-inventory.md ({module and pattern counts})
- rules/{name}-constraints/SKILL.md ({count} constraints)

Inventory stats:
- Modules mapped: {count}
- Utilities cataloged: {count}
- Patterns documented: {count}

Key architectural insights:
- {insight 1}
- {insight 2}
- {insight 3}
```

---

