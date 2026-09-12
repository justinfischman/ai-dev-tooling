# Maestro Packages — Repository Standards

This file defines the mandatory quality gates for all code in this repository.
Every change MUST satisfy these standards before committing.

---

## Pre-Commit Checklist

Before every commit, verify ALL of the following pass:

```bash
# 1. Lint (zero errors required)
uv run ruff check .

# 2. Type check (zero errors required)
uv run mypy --strict <changed-packages>

# 3. Tests (all green required)
UV_INDEX="$(pwd)/index" uv run pytest <changed-package>/tests/ -v

# 4. Build (must succeed for any modified package)
uv build --package <package-name>
```

If any gate fails, fix before committing. Do not skip gates with `# type: ignore`,
`# noqa`, `@pytest.mark.skip`, or similar suppressions unless there is a documented
technical reason in the code.

---

## Testing

### Requirements

- Every public function and method MUST have at least one test.
- Every bug fix MUST include a regression test that fails without the fix.
- Every new feature MUST have tests covering the happy path and at least one edge case.
- Tests MUST pass before committing. A red test suite blocks all commits.

### Conventions

- **Naming:** `test_<unit>_<scenario>_<expected_result>`
- **Location:** `tests/` directory as sibling to `src/` (never inside `src/`)
- **Isolation:** Each test sets up its own state. No test depends on execution order.
- **Mocking:** Mock collaborators, never the unit under test. Use `AsyncMock` for async deps.
- **Fixtures:** Use `pytest` fixtures with `tmp_path` for file I/O. No global mutable state.

### Running Tests

```bash
# Single package
UV_INDEX="$(pwd)/index" uv run --package maestro-core pytest src/di-testing/core/tests/ -v

# All tests
UV_INDEX="$(pwd)/index" uv run pytest -v
```

The `UV_INDEX` env var is required to resolve workspace packages from the local index.

---

## Linting & Formatting

### Ruff

Configuration is in the root `pyproject.toml`. Key settings:

- **Target:** Python 3.12
- **Line length:** 100
- **Rules enabled:** `F` (pyflakes), `E`/`W` (pycodestyle), `I` (isort), `UP` (pyupgrade), `T20` (print), `B` (bugbear)
- **`print()` forbidden** in production code (allowed in `tests/`)

```bash
# Check
uv run ruff check .

# Auto-fix
uv run ruff check --fix .

# Format
uv run ruff format .
```

### Import Order

Ruff enforces isort-compatible import ordering:

1. Standard library
2. Third-party
3. First-party (maestro packages)
4. Local/relative

---

## Type Safety

### Requirements

- ALL code MUST be fully typed. `Any` is banned.
- Every function: all parameters and return type annotated (use `-> None` if no return).
- Every class: instance vars typed in `__init__`, class vars with `ClassVar`.
- Collections MUST be parameterized: `list[str]`, `dict[str, int]` — never bare `list` or `dict`.
- Use modern syntax: `str | None` (not `Optional[str]`), `list[str]` (not `List[str]`).

### Verification

```bash
# Strict mode on changed files
uv run mypy --strict src/di-testing/<package>/src/

# Quick check (non-strict, catches most issues)
uv run mypy src/di-testing/<package>/src/
```

### Banned Patterns

| Pattern | Replacement |
|---|---|
| `Any` | Concrete type, `Protocol`, `object`, or `TypeVar` |
| `# type: ignore` (without code) | Fix the type error or use specific error code |
| Bare `dict`, `list`, `set`, `tuple` | Parameterized: `dict[str, object]`, `list[int]` |
| `Optional[X]` | `X \| None` |
| `List`, `Dict`, `Tuple` from `typing` | Lowercase builtins: `list`, `dict`, `tuple` |

---

## Documentation

### Docstrings

- Every public class, method, and function MUST have a docstring.
- First line: one-sentence imperative summary.
- Use Google-style docstrings (`Args:`, `Returns:`, `Raises:` sections).
- Omit `Args:` only when parameters are obvious from type annotations alone.
- Update docstrings whenever signatures, return types, or behavior change.

```python
def create_service(name: str, config: ServiceConfig) -> MaestroService:
    """Create and register a new service instance.

    Args:
        name: Unique service identifier within the application.
        config: Service configuration including dependencies and settings.

    Returns:
        The fully initialized service, ready for dependency injection.

    Raises:
        DuplicateServiceError: If a service with this name already exists.
    """
```

### README Files

- Each package MUST have a `README.md` explaining: what it does, how to install, basic usage.
- Update README when: public API changes, new features added, dependencies change.

### MCP Server Documentation

This repository bundles documentation as `_docs/*.txt` files inside each package. These are
served via the Maestro MCP context server (`maestro mcp run`) to AI coding assistants.

- When adding or changing public API, ensure the corresponding `_docs/` content is updated.
- Run `make -C docs text` to regenerate Sphinx text output, then `python docs/_scripts/bundle_docs.py` to distribute to packages.

---

## Code Style

### File Size

- Target: under 300 lines per file. Extract when exceeding this.
- Never create `_helpers.py` or `_utils.py` — use a properly named class or module.

### Naming

- **Files/modules:** `snake_case.py`
- **Classes:** `PascalCase`
- **Functions/methods:** `snake_case`
- **Constants:** `UPPER_SNAKE_CASE`
- **Private:** prefix with `_` (no name-mangling `__`)

### Error Handling

- Use custom exception classes, never bare `Exception` or `raise Exception(...)`.
- Each package defines a base exception; specific exceptions inherit from it.
- No bare `except:` — always catch specific types.
- Log exceptions with context (`exc_info=True`).

### Logging

- Use `logging.getLogger(__name__)` — no `print()` in production code.
- Structured logging with `extra={}` for context — no f-strings in log messages.
- Never log secrets, PII, or credentials.

---

## Architecture

### Package Structure

```
src/di-testing/
├── core/          # Shared types, containers, providers, protocols
├── framework/     # App composition, service base, pipeline, openapi
├── infra/         # Cloud-agnostic ABCs + implementations
│   ├── database/        # ABC
│   ├── database/aws/    # DynamoDB implementation
│   └── database/postgres/  # PostgreSQL implementation
├── cli/           # CLI tool (maestro command)
└── pytest-plugin/ # Test utilities
```

### Dependency Rules

- Upper layers depend on lower layers, never the reverse.
- Services import ABCs from infra, never concrete implementations.
- Apps wire everything together via config and `provide()`.
- Implementation selection is driven by `type_key` in config, never hardcoded.

### ABCs and Interfaces

- New methods go on the ABC first (`@abstractmethod`), then all implementations.
- Services depend on the ABC type, never on a concrete class.
- Use `ABC` for owned hierarchies, `Protocol` for cross-package contracts.

---

## Git Conventions

### Commit Messages

Format: `<type>(<scope>): <summary>`

Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `perf`

Scope: package name or area (e.g., `core`, `mcp`, `database`, `cli`)

### Branch Naming

`feature/<desc>`, `fix/<desc>`, `refactor/<desc>`, `docs/<desc>`, `chore/<desc>`

### What NOT to Commit

- `.env` files or secrets
- `.DS_Store`
- `__pycache__/`, `*.pyc`
- `node_modules/`
- `uv.lock` (regenerated per workspace)
- Symlinks (break CI on some runners)
