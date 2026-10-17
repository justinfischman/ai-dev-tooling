---
name: safe-copy-paste-code
description: Safely copy code to a new location with all references properly adapted
keywords:
  - copy
  - adaptation
  - references
input_schema:
  type: object
  properties:
    source:
      type: string
      description: Source file or code block.
    destination:
      type: string
      description: Destination file or module.
    adaptations:
      type: string
      description: Required names, imports, and behavior changes.
  required:
    - source
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Safe Copy-Paste Code

When copying code as a starting point, ensure ALL references are properly adapted.

## Input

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

Copy the assigned files or selected source into the owned destination. Verify the copied inventory and preserve unrelated existing destination content.

### Step 4: Rename Files

Rename only copied destination files according to the recorded identity map; update their own imports and consumers below.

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

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read source identity and consumers, copy only assigned content, rename destination files where needed, and update names/imports/configuration/resource strings. Search for retained identities and verify the adapted implementation within owned destinations.

Command snippets are implementation/validation examples; the acting agent selects permitted execution. Required checks and observed outcomes remain mandatory.
