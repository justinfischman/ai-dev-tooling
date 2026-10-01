<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Delete Code
description: Safely delete code (functions, classes, files) without leaving orphaned references
---

# Safe Delete Code

Safely delete code ensuring no orphaned references, broken imports, or dead code remains.

## Required Input

Ask the user for:
1. **What to delete**: function, class, method, file, or directory
2. **Location**: Where the code is
3. **Reason**: Why it's being deleted (for documentation)

## Execution Steps

### Step 1: Verify Code is Unused

**For functions/classes/methods:**
```bash
rg -n "\b{name}\b" --type py --type ts
rg -n "from .* import.*\b{name}\b"
```

**For files:**
```bash
rg -n "from {module_path}"
rg -n "import {module_path}"
rg -n "{filename}"
```

### Step 2: Check for Dynamic Usage

Sometimes code is called dynamically:
```bash
rg -n "getattr.*{name}"
rg -n '"{name}".*:.*func'
rg -n "importlib.*{module}"
```

### Step 3: Check Test Coverage

```bash
rg -n "{name}" tests/
rg -n "mock.*{name}"
rg -n "patch.*{name}"
```

Tests should be:
- **Deleted** if they only test the deleted code
- **Updated** if they use deleted code as a helper

### Step 4: Check Configuration References

```bash
rg -n "{name}" *.yaml .github/workflows/
rg -n "{name}" pyproject.toml package.json Makefile
rg -n "{name}" AGENTS.md README.md docs/
```

### Step 5: Identify Cascade Deletions

Deleting code may make other code unused:
```
FunctionA (deleting)
  └── calls HelperB (now unused?)
      └── uses UtilC (now unused?)
```

Check each dependency — if it's now unused, remove it too.

### Step 6: Update Exports

**Python `__init__.py`:**
```python
# Remove from __all__ if present
# Remove from imports
```

**TypeScript barrel files:**
```typescript
// Remove from index.ts
```

### Step 7: Execute Deletion

Order of operations:
1. Remove usages (if any were found that need updating)
2. Remove imports of the deleted code
3. Remove exports from `__init__.py` / `index.ts`
4. Delete the code/file
5. Delete orphaned tests
6. Update documentation
7. Clean up any now-unused dependencies

### Step 8: Verify Clean Deletion

```bash
rg -n "\b{name}\b"
python -c "import {package}"
mypy {affected_files}
```

### Step 9: Run Full Test Suite

```bash
pytest
```

## Checklist

- [ ] No remaining imports of deleted code
- [ ] No remaining usages in code
- [ ] No remaining test references
- [ ] No configuration references
- [ ] No documentation references
- [ ] Exports updated
- [ ] Tests pass
- [ ] Linting and type checking pass

## Output

```
Deleted: {name} ({type}) from {location}

Cascade deletions:
- {orphaned_helper} — also removed (no longer used)

Updated files:
- {file1}: Removed import
- {file2}: Updated export

Deleted tests: {count}
Updated docs: {count}

Verification:
- [ ] No orphan references
- [ ] All tests pass
- [ ] No linting errors
```

