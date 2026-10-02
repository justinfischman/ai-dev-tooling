## Phase 6: Validation and Report

Before delivering, verify:

### Advisor completeness
- [ ] Every major module appears in the Module Map
- [ ] Technology stack is complete with versions
- [ ] Wiring Decision Table covers the 10 most common tasks
- [ ] Existing Utilities inventory is exhaustive for non-trivial projects
- [ ] Critical Rules reflect actual project conventions, not generic advice
- [ ] Common Patterns include real file paths and code snippets

### CLAUDE.md quality
- [ ] Each rule references real patterns from the codebase
- [ ] Rules don't duplicate global `~/.claude/CLAUDE.md`
- [ ] Rules are actionable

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
- .claude/agents/{name}-advisor.md ({line count} lines)
- .claude/CLAUDE.md ({count} rules)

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

