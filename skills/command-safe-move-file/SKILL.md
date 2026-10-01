---
name: command-safe-move-file
description: "Safely move or rename a file while updating all imports, configs, and references"
keywords: ["move","module","imports"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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

Check shared-library consumers or frontend aliases and stories. Read [move-cases.md](references/move-cases.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
