<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Modify Dictionary Key
description: Safely add, remove, or rename a dictionary key — catches string-based usages missed by IDEs
---

# Safe Modify Dictionary Key

Safely modify dictionary keys, especially those used in API contracts, database items, or config.

## Required Input

Ask the user for:
1. **Operation**: add, remove, or rename
2. **Current key name** (for rename/remove)
3. **New key name** (for add/rename)
4. **Context**: Where is this dict used? (API response, database item, config, etc.)
5. **Dict/Model name** (optional)

## Why This Is Critical

Dictionary keys are **the most commonly missed** during refactoring because:
- They're strings, not symbols — IDEs don't track them
- They cross system boundaries (API, database, config)
- Breaking them causes **runtime errors**, not compile errors

## Execution Steps

### Step 1: Find All Occurrences

```bash
# Exact key in quotes
rg -n '"{key_name}"'
rg -n "'{key_name}'"

# As dict literal key
rg -n '"{key_name}":'
rg -n "'{key_name}':"

# Key access patterns
rg -n '\["{key_name}"\]'
rg -n '\.get\("{key_name}"'

# TypeScript/JavaScript
rg -n "\.{key_name}\b" --type ts
rg -n "\{ *{key_name}" --type ts
```

### Step 2: Check Validation Models

```bash
rg -n "{key_name}:" --type py
rg -n 'Field\(.*alias.*{key_name}' --type py
```

If renaming, update the Pydantic model:
```python
class MyModel(BaseModel):
    new_key: str = Field(alias="old_key")  # for backward compat
    # OR just rename if no backward compat needed:
    new_key: str
```

### Step 3: Check API Contracts

```bash
rg -n "{key_name}" docs/api/ docs/openapi/
rg -n "{key_name}" tests/
rg -n "{key_name}" src/ frontend/
```

### Step 4: Check Database Usage

**CRITICAL**: If this is a database column/field, existing data may have the old key name. Need a data migration OR support both keys.

### Step 5: Plan Migration Strategy

**For API response keys (breaking change):**
```python
# Support both temporarily
response = {
    "new_key": value,
    "old_key": value,  # deprecated, remove in next version
}
```

**For database attributes:**
```python
value = item.get("new_key") or item.get("old_key")
```

**For internal-only dicts:**
Just rename everywhere — no backward compatibility needed.

### Step 6: Execute Changes

Order:
1. Update model/schema definitions
2. Update all write locations (where dict is created)
3. Update all read locations (where key is accessed)
4. Update serialization/deserialization
5. Update API specs and docs
6. Update frontend if applicable
7. Update tests

### Step 7: Verify Completeness

```bash
rg -n '"{old_key}"'
rg -n "'{old_key}'"
# Should only return backward compat code or historical comments
```

## Output

```
Operation: {rename/add/remove} key "{old_key}" → "{new_key}"

Affected locations:
- Python dict literals: N
- Python dict access: N
- Pydantic models: N
- API specs: N
- Frontend: N
- Config files: N
- Tests: N

Migration strategy:
- [ ] Backward compatible: Yes/No
- [ ] Data migration needed: Yes/No
```

