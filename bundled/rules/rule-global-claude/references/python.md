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

