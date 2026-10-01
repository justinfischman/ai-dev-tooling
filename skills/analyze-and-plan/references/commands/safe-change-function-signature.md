<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Change Function Signature
description: Safely modify a function's parameters or return type, updating all call sites
---

# Safe Change Function Signature

Safely change a function's signature (parameters, return type, defaults) while updating all call sites.

## Required Input

Ask the user for:
1. **Function name**: The function to modify
2. **File location**: Where it's defined
3. **Change type**: add/remove/rename parameter, change type, change return type
4. **Details**: Specifics of the change

## Execution Steps

### Step 1: Analyze Current Signature

Document the current function definition and all its call sites.

### Step 2: Find All Call Sites

```bash
rg -n "{function_name}\(" --type py
rg -n "from .* import.*{function_name}"
```

### Step 3: Categorize Call Patterns

Group calls by how they're invoked:
1. **Positional arguments**: `func(a, b, c)`
2. **Keyword arguments**: `func(param1=a, param2=b)`
3. **Mixed**: `func(a, param2=b)`
4. **Unpacked**: `func(*args, **kwargs)`

### Step 4: Check Interface Implementations

If this is a base class or protocol method:
```bash
rg -n "def {function_name}\(" --type py
```

Ensure all implementations are updated consistently.

### Step 5: Check for Mocks and Test Fixtures

```bash
rg -n "mock.*{function_name}" --type py
rg -n "patch.*{function_name}" --type py
```

### Step 6: Plan the Migration

- **Adding a parameter**: Add with default value if possible (backward compatible)
- **Removing a parameter**: Check no call site passes it
- **Renaming a parameter**: Update all keyword argument usages
- **Changing types**: Update all call sites + consumers of return value

### Step 7: Execute Changes

Order of operations:
1. Update the function definition
2. Update all call sites (same file → same package → external packages)
3. Update interface definitions (base classes, protocols)
4. Update all implementations
5. Update test mocks and fixtures
6. Update type hints throughout
7. Update documentation

### Step 8: Handle Breaking Changes

If this is a breaking change, use a deprecation wrapper:
```python
def old_function(*args, **kwargs):
    """Deprecated: Use new_function instead."""
    import warnings
    warnings.warn("old_function is deprecated", DeprecationWarning, stacklevel=2)
    return new_function(*args, **kwargs)
```

### Step 9: Verify Type Safety

```bash
mypy {affected_files}
```

### Step 10: Run Tests

```bash
pytest -k "{function_name}"
pytest {affected_test_files}
```

## Common Pitfalls

1. **Positional vs keyword calls** — renaming params breaks keyword calls
2. **Default value changes** — may change behavior silently
3. **Optional to required** — breaks calls without that arg
4. **Interface violations** — subclasses must match base signature
5. **API endpoint functions** — update spec and contract docs

## Output

```
Modified: {function_name} in {file}

Signature change:
  Before: def func(param1: str) -> dict
  After:  def func(param1: str, param2: int = 0) -> dict

Updated call sites: N files
Updated tests: M files
Updated mocks: K instances

Verification:
- [ ] Type checking passed
- [ ] All tests passed
```

