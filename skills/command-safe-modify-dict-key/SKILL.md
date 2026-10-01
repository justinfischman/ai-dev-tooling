---
name: command-safe-modify-dict-key
description: "Safely add, remove, or rename a dictionary key — catches string-based usages missed by IDEs"
keywords: ["dictionary","serialization","migration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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
Read [example 1](references/examples.md#example-1) for this pattern.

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
Read [example 2](references/examples.md#example-2) for this pattern.

**For database attributes:**
Read [example 3](references/examples.md#example-3) for this pattern.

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

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
