# Global Rules

## Core: Always Apply

### Never Avoid Breaking Tests

**NEVER make a decision to avoid breaking a test.** Code correctness is the priority. If a change will break a test, the test may be broken — not the change.

**Decision process when a change breaks a test:**
- New requirements changed the contract → the TEST is invalid → update test to match new contract
- The code change has a bug → the CODE is wrong → fix the code
- Test was testing internal implementation details that changed → the TEST is brittle → rewrite to test behavior, not implementation

**Never use workarounds to preserve tests:**

| Workaround | Why It's Wrong | Correct Action |
|---|---|---|
| `# type: ignore` | Hides type errors | Fix the types properly |
| `Any` instead of proper type | Avoids type checking | Use the correct type |
| Leaving method half-implemented | Avoids breaking callers | Implement fully, update callers |
| Skipping a fix | "Tests pass" ≠ "code is correct" | Fix the code, update tests |
| Adding fallback for old API | Two APIs = confusion | Remove old API, update callers |

---

### Never Relax Constraints

**When code violates a type constraint, interface contract, or validation rule: fix the code, never weaken the constraint.**

If a response model requires `type[BaseModel]` and a handler passes `dict`, create a proper response model class — do NOT change the field to accept `type`.

| Violation | Wrong Fix | Correct Fix |
|---|---|---|
| Response model fails validation | Change field to `type` | Create a proper model class |
| Return type mismatch | Add `# type: ignore` | Fix the return value |
| Missing method on ABC | Skip the method | Implement it in all subclasses |
| Using `Any` where a type exists | Leave it | Define the proper type |

**Never:** add `# type: ignore` to suppress a real type error, use `Any` where a specific type exists, use `Optional` workarounds to bypass strict fields, weaken a `BaseModel` constraint to `dict` or `type`.

---

### Post-Change Audit

**After EVERY prompt with code changes, audit docs and tests and REPORT what is stale.** Only fix files that are directly part of your current task.

**Key principle — Report, Don't Cascade:** Do NOT modify files outside your task scope just because they reference something you changed. Only when your task is complete, take the list of files that are out of scope and identify whether any changes were breaking and ask about creating a plan to THEN AND ONLY THEN perform the cascaded updates. 

**Audit steps:**
1. List every file created, modified, or deleted.
2. Run `git diff` on every modified file — verify you didn't accidentally revert committed work from other processes.
3. For each changed file, locate the nearest `README.md`, `AGENTS.md`, and `tests/` directory.
4. Classify issues as in-scope (fix it) or out-of-scope (report it, don't fix it).
5. Run the relevant test suite.
6. End response with:

```
POST-CHANGE AUDIT
- Files changed: {list}
- Docs updated (in-scope): {list or "none needed"}
- Tests updated (in-scope): {list or "none needed"}
- Out-of-scope staleness detected: {list or "none"}
- Tests run: {PASSED | FAILED — details}
```

---

### Implementation Plan Discipline

**Plans are read-only during implementation.** When the user says "implement the plan," the plan file is read-only reference — do not edit it. Use todo items to track progress; only modify the plan file if the user explicitly asks.

**Every implementation plan MUST include:**
- Documentation & Testing Phase: update `README.md` for affected packages; update `AGENTS.md` **only where one already exists** (it is optional — short bullets describing how to develop/use the package; never create one just to satisfy this phase); add/update unit tests; verify all existing tests still pass
- Integration Validation Phase: rebuild affected wheels/packages, run the full test suite, start local servers and verify they work

**Exclude deprecated projects** — identify and skip deprecated directories/components from change plans.

**Dynamic over static:** When metadata exists to drive behavior, prefer dynamic generation over static configuration (API specs from schemas, version routing from registries, not hardcoded if/else).

---

### Pilot Before Broad Application

Every non-trivial change must be proven on a small-scale pilot before being applied broadly.

**The pilot loop:**
```
1. PROPOSE  → Draft the approach (steps, code patterns, config changes)
2. APPLY    → Execute on ONE representative target
3. REVIEW   → Examine: build, test, run, inspect output
4. REFINE   → If wrong/incomplete, update the approach; return to step 2
5. LOCK     → Approach finalized; apply identical steps to all remaining targets
```

**Do not patch around a broken approach.** Fix the method. A patched pilot produces a recipe that needs patching on every subsequent target.

**When this applies:** change touches 2+ services/packages; new pattern being introduced; refactoring shared code; migration.

**When NOT required:** bug fix in one file, config-only change with no behavioral impact, single-file feature addition.

---

### Conversation Degradation Stop

**If you notice quality deteriorating in the current conversation, STOP immediately.**

**Signs of degradation:**
- Rules being skipped (post-change audit missing, TDD not followed, docs not updated)
- Code duplication (creating something that already exists)
- Increasing errors (fixes introducing new bugs)
- Context loss (forgetting earlier decisions, contradicting prior work)
- Shortcuts appearing (`# type: ignore`, `Any` creeping in, tests skipped "for now")

**What to do:** stop all implementation work, summarize current state (completed/remaining/what went wrong), tell the user the conversation has degraded and recommend a new chat with the summary as context.

---

### Command Discovery Before Action

When uncertain how to execute a task, ALWAYS search for existing commands/agents before manual execution.

**Discovery order:**
1. Check `AGENT-INDEX.md` (or equivalent) for orchestrators and commands that match the task domain.
2. Use a universal/routing agent if available for complex cross-domain tasks.
3. Manual execution only if: no matching command exists, task is too simple, task is truly unique/one-off.

**Loop prevention:** NEVER create circular delegation. Maximum delegation depth: 3 levels (Universal Agent → Orchestrator → Specific Command → EXECUTE). At level 3, execute directly. If you detect a potential loop, stop and execute manually.

---

### Input Sanitization

ALL user inputs at system boundaries must be validated, sanitized, and escaped.

**Common threats to prevent:**
- XSS: sanitize HTML/JavaScript (use DOMPurify for frontend)
- SQL injection: use parameterized queries, never string concatenation
- Path traversal: validate file paths (`..` check, `Path.resolve()`, confirm within allowed directory)
- Command injection: never use user input in shell commands
- NoSQL injection: validate query parameters

**Python pattern:**
```python
class UserInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    email: str = Field(..., pattern=r'^[\w\.-]+@[\w\.-]+\.\w+$')
```

### Protected Configuration Directory Access

Certain protected directories (such as `.claude/`, `.cursor/`, `.gemini/`, `.codex/`) may be blocked for standard `Read`, `Write`, or `Edit` tools by platform-level security policies.

**Workaround — use `python3` via shell/terminal:**
```bash
# Read
python3 -c "print(open('path/to/config.json').read())"

# Write
python3 -c "import json; json.dump(data, open('path/to/config.json', 'w'), indent=2)"

# List directory
python3 -c "import os; print(os.listdir('path/to/dir/'))"
```

This applies any time an agent needs to create or update configuration files in platform-protected dot-directories.

---

### Subagent Calling
**Always fork context passed to a subagent**
- Make sure the subagent knows what to do and where to look.
- It should only know what it needs. 
- Use isolated/forked context (`context: fork`) so that subagents do not inherit unnecessary conversation bloat.

---

