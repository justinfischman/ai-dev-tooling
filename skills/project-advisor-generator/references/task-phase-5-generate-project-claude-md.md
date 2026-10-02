## Phase 5: Generate Project CLAUDE.md

> **`.claude/` write restriction:** Same as Phase 4 — use `python3` via `Bash` to write `.claude/CLAUDE.md`.

Create `.claude/CLAUDE.md` with rules tailored to the project's conventions.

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

Structure `.claude/CLAUDE.md` as `##` sections, one per rule group:

```markdown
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
- Not duplicate global rules in `~/.claude/CLAUDE.md`

---

