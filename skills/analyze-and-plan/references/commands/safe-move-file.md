<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Move/Rename File
description: Safely move or rename a file while updating all imports, configs, and references
---

# Safe Move/Rename File

Safely move or rename a file ensuring all imports, references, and configurations are updated.

## Required Input

Ask the user for:
1. **Current path**: Full path to the file
2. **New path**: Desired new location/name
3. **Reason** (optional): Why the move is needed (for commit message)

## Execution Steps

### Step 1: Analyze Current File

**For Python files:**
```bash
rg -n "from {module_path} import"
rg -n "import {module_path}"
cat $(dirname {file})/__init__.py
```

**For TypeScript/JavaScript files:**
```bash
rg -n "from ['\"].*{filename}['\"]"
rg -n "import.*from ['\"].*{filename}['\"]"
```

### Step 2: Check Configuration References

- Build configuration files — handler paths, entry points, package includes
- CI/CD pipeline configs — deployment workflows, paths
- `pyproject.toml` / `package.json` — package configs, entry points
- `tsconfig.json` — frontend/TypeScript paths
- Package `__init__.py` / barrel files — module exports

### Step 3: Check Documentation References

- AGENTS.md files — architecture documentation
- README.md files — setup instructions
- Code comments with file paths

### Step 4: Execute the Move

1. Create new directory if needed
2. Move the file
3. Update the file's own imports (relative imports may break)
4. Update all external imports
5. Update `__init__.py` files (remove from old, add to new)
6. Update configuration files
7. Update documentation

### Step 5: Verify No Broken References

```bash
# Check for old path references
rg -n "{old_path}"
rg -n "{old_module_name}"

# Run import checks
python -c "from {new_module_path} import *"

# TypeScript check
npx tsc --noEmit
```

### Step 6: Run Tests

```bash
pytest {related_test_files}
```

## Special Cases

### Moving a Shared Library Package

1. Update all consumer imports
2. Update dependency declarations in all dependent packages
3. Update lock files (`uv lock`)
4. Rebuild dependent services

### Moving Frontend Components

1. Update all component imports
2. Update barrel files (index.ts)
3. Check for path aliases in tsconfig
4. Update Storybook stories if present

## Output

```
Moved: {old_path} → {new_path}

Updated references:
- Import statements: X files
- Configuration files: Y files
- Documentation: Z files

Verification:
- [ ] Linting passed
- [ ] Type checking passed
- [ ] Tests passed
- [ ] No orphan references found
```

