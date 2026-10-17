---
name: safe-move-file
description: Safely move or rename a file while updating all imports, configs, and references
keywords:
  - move
  - module
  - imports
input_schema:
  type: object
  properties:
    source_path:
      type: string
      description: Existing file.
    destination_path:
      type: string
      description: New path.
    repository_path:
      type: string
      description: Scope for reference updates.
  required:
    - source_path
    - destination_path
    - repository_path
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Safe Move/Rename File

Safely move or rename a file ensuring all imports, references, and configurations are updated.

## Input

Ask the user for:
1. **Current path**: Full path to the file
2. **New path**: Desired new location/name
3. **Reason** (optional): Why the move is needed (for commit message)

## Execution Steps

### Step 1: Analyze Current File

Read the file and locate its module identity, exports, own relative imports, and callers. Search Python import forms and TypeScript/JavaScript module references across the assigned repository, then verify relevant matches. Inspect package initialization or barrel exports where applicable. Return the affected paths and unresolved external consumers before moving anything.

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

Search for the old path and module identity across the assigned source, tests, configuration, exports, and documentation. Classify any remaining references as deliberate compatibility, unrelated matches, or defects. Verify the new module resolves and run applicable import/build/type checks using the project's existing validation commands.

### Step 6: Run Tests

Run behavior tests for the moved module and affected consumers. Inspect actual outcomes; a successful move operation alone does not establish correct imports or preserved behavior. Return unresolved checks or out-of-scope consumers as work requirements.

## Special Cases

Check shared-library consumers or frontend aliases and stories. Read [move-cases.md](references/move-cases.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read/search source imports, consumers, configuration, exports, and documentation; create the assigned destination directory, move/rename the file, and edit affected relative imports and references. Verify absence of stale paths, imports, compilation, and affected behavior.
