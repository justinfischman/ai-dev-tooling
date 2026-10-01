<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Copy-Paste Code
description: Safely copy code to a new location with all references properly adapted
---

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

Create mapping:
```
Old Name           → New Name
-------------------|-------------------
old_service       → new_service
OldClass          → NewClass
OLD_CONSTANT      → NEW_CONSTANT
/api/old/path     → /api/new/path
old_table         → new_table
```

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
```python
# Before:
table_name = "old-table"
bucket_path = "old-service/data/"
log.info("Processing old service request")

# After:
table_name = "new-table"
bucket_path = "new-service/data/"
log.info("Processing new service request")
```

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

At top of main file:
```python
"""
{NewName} — Description.

Based on: {old_name} (copied YYYY-MM-DD)
Purpose: Why this was created as a copy

Changes from original:
- [List key differences]
"""
```

## Checklist

String replacements done:
- [ ] Module/package name
- [ ] Class names
- [ ] Function names
- [ ] Variable names
- [ ] File/directory names
- [ ] Import statements
- [ ] Configuration keys
- [ ] Database table names
- [ ] Storage paths
- [ ] API endpoints
- [ ] Environment variables
- [ ] Log/error messages
- [ ] Comments and docstrings
- [ ] Test file names and assertions

## Output

```
Copied: {source} → {destination}

Name replacements:
- old_service → new_service (X occurrences)
- OldClass → NewClass (Y occurrences)

Files created: {list}

Verification:
- [ ] No old references remaining
- [ ] Imports work
- [ ] Tests pass
```

