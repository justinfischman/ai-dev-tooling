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
Read [example 1](../references/examples.md#example-1) for this pattern.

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
Read [example 2](../references/examples.md#example-2) for this pattern.

**For database attributes:**
Read [example 3](../references/examples.md#example-3) for this pattern.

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

