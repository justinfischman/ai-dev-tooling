## Phase 5: Generate project rule capsules

Create `rules/{project-name}-constraints/SKILL.md` in the authorized collection output directory. Declare this rule from the generated advisor and its guidance skill. Native client instruction files are separate requested projections; do not write personal or client configuration implicitly.

### Rule selection matrix

Select rules based on what you discovered:

| Condition | Rules to Include |
|-----------|-----------------|
| TypeScript project | Strict typing, no `any`, import ordering, naming |
| React/Next.js project | Component structure, hooks rules, state management |
| Python project | Type hints, no `Any`, import ordering, naming |
| API endpoints present | Auth requirement, validation, error handling, response shapes |
| Database/ORM present | Repository pattern, query conventions, migration strategy |
| Test files present | Test structure, naming conventions, mocking approach |
| Monorepo structure | Dependency rules, package boundaries, explicit deps |
| Auth system present | How auth is handled, what's required on every endpoint |
| Layered architecture | Layer rules, dependency direction, what can depend on what |

### Rule format

Use canonical rule frontmatter followed by `##` sections, one per rule group:

```markdown
---
name: "{project-name}-constraints"
description: "Required architecture and development constraints for {project-name}."
keywords: ["{project-name}", architecture, conventions]
---

# Project Rules

## [Category: e.g., Architecture Layer Rules]

[Rule description based on actual project patterns]

**Rules:**
1. [Specific rule from codebase]
2. [Specific rule from codebase]

**Examples from this codebase:**
- [Real file path showing the right way]
- [Real pattern observed in the project]

---

## [Next Category]
...
```

Rules must:
- Reference actual patterns from the codebase (not generic best practices)
- Include real file paths as examples where helpful
- Be specific enough to follow mechanically
- Avoid duplicating existing applicable rules; declare their canonical dependencies instead.

---

