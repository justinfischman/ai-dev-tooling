---
name: rule-global-windsurf
description: "Apply global windsurf constraints. **NEVER make a decision to avoid breaking a test.** Code correctness is the priority. If a change will break a test, the test may be broken — not the change."
keywords: ["global","windsurf"]
---

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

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

## Design: Always Apply

### SOLID Principles

**S — Single Responsibility:** Each class owns one coherent responsibility. Services orchestrate one business operation. Processors perform one transformation. Validators check one rule. Repositories encapsulate persistence for one entity type. Flag any class exceeding ~300 lines or ~10 public methods.

**O — Open/Closed:** Extend behavior by adding new classes, strategies, or registrations — not by editing existing ones. Strategy pattern, registration, pipeline steps, decorator registries are all extension points.

**L — Liskov Substitution:** Every implementation of an ABC must honor the full contract. Return types, exception behavior, and side effects must match across all implementations.

**I — Interface Segregation:** Prefer small, focused interfaces. Use `ABC` when you own all implementations and need mandatory enforcement. Use `Protocol` for capability contracts and cross-package boundaries.

| Use `ABC` when | Use `Protocol` when |
|---|---|
| You own all implementations | You define a capability contract |
| Methods must be enforced at instantiation | Structural (duck) typing is sufficient |
| Interface is central to a library's identity | Interface crosses package boundaries |

**D — Dependency Inversion:** Services depend on abstract interfaces, never on concrete infrastructure classes. Never import or instantiate `S3Storage`, `PostgresDatabase`, etc. directly in services.

---

### Object-Oriented Reasoning

**When designing code, start with objects — not processes, workflows, or step sequences.**

**Required reasoning order:**
1. List the objects/entities that exist.
2. For each: what it is, what state it owns, what it can do.
3. Identify generalizations — shared properties/capabilities become a common parent; shared behavior lives there, not duplicated.
4. Define interactions — who talks to whom, what they request, what they must NOT know about each other.
5. Only then describe behavior as collaboration between objects.

**Rules:**
- Put behavior where the relevant state lives — not in a central orchestrator.
- Each object: small, cohesive purpose. No god/manager/orchestrator classes unless truly necessary.
- Prefer decoupled collaboration over centralized control.
- Never assign responsibilities to an object that doesn't own the needed state.
- Use generalization to remove duplication, but don't force inheritance where it doesn't fit.

**Final check before any design answer:**
- What are the objects? What does each know? What can each do?
- What can be generalized without forcing abstraction?
- How do they interact without tight coupling?

If a design is mostly a sequence of steps, **stop and refactor** into objects with owned state, clear responsibilities, and explicit interactions.

---

### Interface-First Design

All functionality must be defined in base interfaces — methods belong on ABCs/Protocols, not just on implementations.

**When adding new methods:**
1. Add to base interface first (`@abstractmethod`)
2. Implement in ALL implementations
3. Update tests

**Services must use interfaces, not concrete implementations.** If `MyService` needs a `FileStore`, it receives `FileStore` (ABC) — not `S3FileStore`.

**ABC vs Protocol decision table:**

| Question | ABC | Protocol |
|---|---|---|
| Do you own all implementations? | Yes | Not necessarily |
| Must subclasses explicitly inherit? | Yes | No |
| Does it cross package boundaries? | Rarely | Often |
| Is it a library's core abstraction? | Yes | No — it's a capability |
| Can unrelated classes satisfy it? | No (must inherit) | Yes (duck typing) |

---

### Class Design Guidelines

**1. Composition over inheritance.** Reserve inheritance for true "is-a" relationships. Compose collaborators via constructor injection for everything else.

**2. Max 3 levels of inheritance:** ABC/Framework → Domain Base → Concrete. If you need a 4th level, refactor shared behavior into a mixin or composed collaborator.

**3. Class size limits:**
- ~300 lines → extract collaborators or split responsibilities
- ~10 public methods → likely handling too many concerns
- ~7 constructor parameters → use a config object or decompose

**4. Constructor discipline:** All dependencies injected via `__init__`, stored as instance attributes. No hidden dependencies created inside methods. No mutable class-level state (class attributes should be `ClassVar` constants only).

**5. Typed composition:** Never `Any` on composed attributes or method parameters. Define a `Protocol` when the concrete type varies.

**6. Method visibility:** Start `_private`. Promote to public only when an external consumer needs it. No name-mangled `__method()` — complicates testing and inheritance.

**7. No god classes.** If a class has more than 2-3 distinct responsibilities, extract collaborator classes.

---

## Python: Always Apply

### Require Type Hints

All Python code MUST be fully typed. **`Any` is banned.** Every value must have a concrete type, Protocol, ABC, or `object`.

**What must be typed:**
- Functions/methods: all parameters and return type (`-> None` if no return)
- Class attributes: instance vars in `__init__`, class vars with `ClassVar`
- Variables: annotate when type is non-obvious
- Generic collections: all `dict`, `list`, `tuple`, `set` must have type parameters — bare collections banned
- `**kwargs`: must be `**kwargs: object` or explicit keyword params, never `**kwargs: Any`

**Modern syntax (Python 3.12+):**
```python
list[str]       # NOT List[str]
dict[str, int]  # NOT Dict[str, int]
str | None      # NOT Optional[str]
```

**Use `dict[str, object]` or TypedDict instead of `dict[str, Any]`.**

**After modifying any `.py` file:**
1. Verify every new/changed function has full parameter + return annotations
2. Verify every new/changed class has typed attributes
3. Run `mypy --strict` on changed files
4. If signature changed, confirm type compatibility at all callers

---

### Max File Size: ~300 Lines

**Every source file should be under ~300 lines.** When a file exceeds this, extract cohesive pieces.

**Extraction strategy (in order of preference):**
1. Group loose functions into a class — free functions sharing state belong as methods on a class that owns that context.
2. Split by responsibility — separate models, IO, logic, formatting into their own modules.
3. Extract an intermediate base class — when concrete classes duplicate behavior, pull shared logic into an abstract base.
4. Promote to a package — if 3+ modules emerge, convert to a directory with `__init__.py` re-exports.

**Never create `_helpers.py` or `_utils.py`** — create a proper class instead. Don't split purely by function count; don't break logical cohesion.

---

### Async for I/O Operations

Use `async`/`await` for ALL I/O-bound operations: database queries, file/object storage, external API calls, multiple concurrent operations.

```python
# Concurrent I/O
async def fetch_multiple(ids: list[str]) -> list[dict[str, object]]:
    return await asyncio.gather(*[fetch_one(id) for id in ids])
```

Use `asyncio.gather()` for multiple independent I/O operations that can run concurrently.

**When NOT to use:** CPU-bound computation (use `ProcessPoolExecutor`), libraries that lack async support (wrap with `asyncio.to_thread`).

---

### Pydantic for Validation

Use Pydantic models for all API request validation, response serialization, and DTOs. Never manual validation with `if "name" not in body`.

```python
class CreateItemRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    category: Literal["standard", "premium"]
    quantity: int = Field(..., ge=1, le=1000)
```

---

### Logging and Error Handling Standards

**Logging:**
- Use project logger (`logging.getLogger(__name__)`) — no `print()` statements
- Use structured logging with `extra` parameter for context — no f-strings in log messages
- Include `exc_info=True` on error logs
- Never log secrets or PII (passwords, API keys, tokens, SSN)

**Log levels:**
| Level | When to Use |
|---|---|
| `DEBUG` | Detailed diagnostic info (dev only) |
| `INFO` | Normal operations (job started, API call succeeded) |
| `WARNING` | Unexpected but recoverable (retry, fallback) |
| `ERROR` | Operation failed (exception caught) |
| `CRITICAL` | System-level failure (database unreachable) |

**Error handling:**
- Use custom exceptions, not generic `Exception`
- Every package should have: a base exception class, specific exceptions inheriting from base
- No bare `except:` clauses — always catch specific exception types
- Always log exceptions with context (`extra` dict + `exc_info=True`)
- API error response format: `{"error": ExceptionClass, "message": str(e), "correlation_id": id, "timestamp": iso}`

---

## TypeScript: Always Apply

### Require TypeScript Types

All TypeScript code MUST be fully typed. `any` is **forbidden** — use `unknown` and narrow, or define a proper type.

**What must be typed:**
- All function parameters and return types (including arrow functions and callbacks)
- React components: exported Props interface, typed state, context, refs, event handlers
- Variables: annotate when inference is insufficient (API responses, empty arrays, parsed JSON)
- API responses: define interfaces for all request/response shapes — never cast to `any`
- `interface` for object shapes, `type` for unions/intersections

**After modifying any `.ts` or `.tsx` file:**
1. Verify no `any` introduced — search for `: any`, `as any`, `<any>` in changed files
2. Run `npx tsc --noEmit` to verify type safety
3. If interface changed, confirm compatibility at all importers
4. If component props changed, check all usages for breakage

---

## Security & Git: Always Apply

### No Hardcoded Credentials

NEVER hardcode credentials, API keys, JWT secrets, database passwords, or encryption keys in code. Use environment variables (`os.getenv()` / `process.env`), injected secrets, or IAM/role-based auth. Store local dev secrets in `.env` files (gitignored). Never commit `.env`.

### Authorization Required

ALL API endpoints MUST require authorization EXCEPT: health checks (`/health`, `/ping`) and public docs (`/docs`, `/openapi.json`). Use middleware/decorator pattern — verify JWT or session token before processing any protected request. Test that unauthorized access returns 401.

### No Symlinks in Git

Never commit symlinks to git. They cause CI/CD failures on self-hosted runners and cross-platform issues. Check with `git ls-files -s | grep "^120000"`. Use `.gitignore` to exclude symlinks. Remove committed symlinks with `git rm --cached <path>`.

### Git Best Practices

**Branch naming:** `feature/<desc>`, `fix/<desc>`, `hotfix/<desc>`, `chore/<desc>`, `refactor/<desc>`, `docs/<desc>`

**Commits:** Conventional Commits format — `<type>(<scope>): <summary>` in imperative mood, max 72 chars, focus on WHY not what.

**Never force-push** to `main`/`master` or shared branches. Always commit lock files. Never commit `.env`, secrets, `.DS_Store`, `node_modules/`, `__pycache__/`.
## DEVLANG Instruction Language
Full language spec: @~/.devlang/schema/SPEC.md
XSD schema:         ~/.devlang/schema/devlang.xsd
XML catalog:        ~/.devlang/schema/catalog.xml
