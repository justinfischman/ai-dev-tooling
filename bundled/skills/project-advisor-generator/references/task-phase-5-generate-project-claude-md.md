## Phase 5: Generate project rule capsules

Create `rules/{project-name}-constraints/RULE.yaml` in the authorized collection output directory. Declare this rule from the generated advisor and its guidance skill. Native client instruction files are separate requested projections; do not write personal or client configuration implicitly.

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

Use the canonical rule YAML schema and put each evidence-backed rule group inside
`instructions`. Select activation explicitly instead of hiding a client-specific
path flag in metadata.

```yaml
schemaVersion: 1
kind: rule
name: "{project-name}-constraints"
description: "Required architecture and development constraints for the project."
version: 1.0.0
keywords: [architecture, conventions]
activation: {mode: always}
instructions: |
  # Project Rules

  ## Architecture layer rules
  Describe constraints observed in the actual project.
  1. State a specific dependency-direction rule.
  2. State its required validation or verification.

  ## Examples from this codebase
  Name actual inspected files and patterns; replace these instructions with evidence.

  ## Additional groups
  Add the remaining discovered constraints without duplicating imported rule packages.
```

Rules must:
- Reference actual patterns from the codebase (not generic best practices)
- Include real file paths as examples where helpful
- Be specific enough to follow mechanically
- Avoid duplicating existing applicable rules; declare their canonical dependencies instead.

---

