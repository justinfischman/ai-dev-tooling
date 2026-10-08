---
name: safe-copy-paste-code
description: "Safely copy code to a new location with all references properly adapted"
keywords: ["copy","adaptation","references"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Safe Copy-Paste Code

When copying code as a starting point, ensure ALL references are properly adapted.

## Required Input

1. **Source**: File/code being copied
2. **Destination**: Where it's going
3. **Purpose**: Why copying (template, similar feature, etc.)

## Why This Is Critical

Copied code often retains old module names, class names, hardcoded strings, config keys, and
test references. These become bugs that are hard to track down.

## Execution Steps

### Step 1: Understand What's Being Copied

Before copying, note:
- Module/package name
- Class/function names
- Import statements
- Configuration references
- Database table/key references
- Storage bucket/path references
- API endpoint paths
- Environment variable names

### Step 2: Plan Name Changes

Record each source-to-target identity change. Read [name-map.md](templates/name-map.md).

### Step 3: Copy Files

```bash
cp -r {source_directory} {destination_directory}
# or single file:
cp source.py destination.py
```

### Step 4: Rename Files

```bash
mv new_service/old_handler.py new_service/new_handler.py
```

### Step 5: Update All References Systematically

**String literals (CRITICAL — most commonly missed):**
Read [example 1](references/examples.md#example-1) for this pattern.

**Package/class/function names, config keys, environment variables** — all must be updated.

### Step 6: Update Build Configuration

- `pyproject.toml` / `package.json` — package name, description
- `Makefile` / build scripts — hardcoded paths
- Deployment/infrastructure config — resource definitions

### Step 7: Search for Missed References

```bash
rg -n "{old_name}" {new_directory}/
rg -n "{OldName}" {new_directory}/
rg -n "{old-name}" {new_directory}/
rg -n "{OLD_NAME}" {new_directory}/
```

### Step 8: Add Documentation Comment

Adapt the module provenance comment to the actual copied code. Read [provenance.md](templates/provenance.md).

## Checklist

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
