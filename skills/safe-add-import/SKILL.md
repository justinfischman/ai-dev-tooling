---
name: safe-add-import
description: "Safely add an import statement checking for circular dependencies and naming conflicts"
keywords: ["imports","circular-dependencies","python"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Safe Add Import

Safely add an import statement, checking for circular dependencies and naming conflicts.

## Required Input

1. **What to import**: module, function, class, constant
2. **From where**: The source module
3. **Into which file**: The target file

## Execution Steps

### Step 1: Check for Circular Import Risk

Map the import graph:
```
Target file imports → Source module
Source module imports → ???
```

If source module imports target file (directly or transitively), you have a circular import.

```bash
rg -n "^from|^import" {source_module}
```

### Step 2: Check for Naming Conflicts

```bash
rg -n "\b{import_name}\b" {target_file}
```

If conflict exists, use aliased import:
Read [example 1](references/examples.md#example-1) for this pattern.

### Step 3: Determine Import Style

**Absolute imports (preferred):**
Read [example 2](references/examples.md#example-2) for this pattern.

**Relative imports (within same package):**
Read [example 3](references/examples.md#example-3) for this pattern.

### Step 4: Check Import Location

Imports should be at top of file, grouped:
1. Standard library imports
2. Third-party imports
3. Local application imports

Read [example 4](references/examples.md#example-4) for this pattern.

### Step 5: Handle Circular Imports

**Option A: Move import inside function (lazy import)**
Read [example 5](references/examples.md#example-5) for this pattern.

**Option B: Use TYPE_CHECKING**
Read [example 6](references/examples.md#example-6) for this pattern.

**Option C: Refactor** — extract shared code to a third module.

### Step 6: Add the Import

Add in correct section, alphabetized:
Read [example 7](references/examples.md#example-7) for this pattern.

### Step 7: Verify

```bash
python -c "from {target_module} import *"
mypy {target_file}
ruff check {target_file}
```

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
