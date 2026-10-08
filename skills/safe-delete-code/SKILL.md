---
name: safe-delete-code
description: "Safely delete code (functions, classes, files) without leaving orphaned references"
keywords: ["delete","unused-code","exports"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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
Read [example 1](references/examples.md#example-1) for this pattern.

**TypeScript barrel files:**
Read [example 2](references/examples.md#example-2) for this pattern.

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

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
