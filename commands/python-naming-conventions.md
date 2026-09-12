---
name: Python Naming Conventions
description: Reference for Python naming standards — snake_case, PascalCase, UPPER_SNAKE_CASE conventions for functions, classes, constants, modules, and special cases.
---

# Python Naming Conventions

| Element | Convention | Example |
|---|---|---|
| Functions / methods | `snake_case` | `calculate_total_score()` |
| Variables | `snake_case` | `user_name = "john"` |
| Classes | `PascalCase` | `class DataProcessor:` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_RETRY_COUNT = 3` |
| Private members | Single underscore prefix | `_internal_helper()` |
| Module names | `snake_case` | `data_utils.py` |
| Package names | `snake_case` (short) | `mypackage` |
| Type variables | `PascalCase` or single uppercase | `T`, `TModel` |
| Protocols | `PascalCase` (adjective/capability) | `Serializable`, `Cacheable` |
| Enums | `PascalCase` class, `UPPER_SNAKE_CASE` members | `class Color:` with `RED = "red"` |

## Examples

**Good:**
```python
user_name = "john"
def calculate_total_score() -> int: ...

class DataProcessor:
    MAX_BATCH_SIZE: ClassVar[int] = 100

    def _internal_helper(self) -> None: ...

class Color(Enum):
    RED = "red"
    BLUE = "blue"
```

**Bad:**
```python
def calculateScore(): ...      # camelCase function — wrong
class data_processor: ...      # snake_case class — wrong
max_retry_count = 3            # lowercase constant — wrong
def __mangled_name(): ...      # name mangling — avoid
```

## Enforcement

```toml
# ruff configuration
[tool.ruff]
select = ["N"]  # Enable naming convention checks
```

## Special Cases

- **ABC subclass names**: `PascalCase` matching the concept, not the suffix (`UserRepository`, not `UserRepositoryImpl`)
- **Test functions**: `test_<function>_<scenario>_<expected_outcome>` (snake_case with underscores for readability)
- **Private class attributes**: `_name` (single underscore) — avoid `__name` (name mangling makes inheritance harder)
