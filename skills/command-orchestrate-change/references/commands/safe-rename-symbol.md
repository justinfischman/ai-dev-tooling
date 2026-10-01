<!-- Portable skill; edit this capsule directly. -->

---
name: Safe Rename Symbol
description: Safely rename a variable, function, class, or constant across the entire codebase
---

# Safe Rename Symbol

Safely rename any symbol (variable, function, class, constant, method) ensuring all references are updated.

## Step 0: Get Required Information

If not already provided, ask:
- What is the current name?
- What should the new name be?
- What type is it? (variable, function, class, constant, method)

## Execution Steps

### Step 1: Find All Occurrences

```bash
# Direct usages
rg -n "\b{old_name}\b" --type py --type ts --type tsx

# In strings (dictionary keys, API fields)
rg -n '"{old_name}"'
rg -n "'{old_name}'"

# In YAML/JSON configs
rg -n "{old_name}:" --type yaml --type json
```

### Step 2: Categorize Occurrences

Group findings into:
1. **Direct code references** (imports, calls, definitions)
2. **String literals** (dict keys, API fields, error messages)
3. **Configuration files** (YAML, JSON, env files)
4. **Documentation** (AGENTS.md, comments, docstrings)
5. **Tests** (assertions, fixtures, mocks)

### Step 3: Check for Hardcoded Dictionary Keys

**CRITICAL**: Dictionary keys are often missed. Search specifically:

```python
data["{old_name}"]
data.get("{old_name}")
"{old_name}": value  # dict literals
```

### Step 4: Check API Contracts

If the symbol appears in API request/response:
- Check API specs and OpenAPI/contract documentation
- Check validation models for `Field(alias="{old_name}")`
- Check frontend API call expectations
- Consider backward compatibility needs

### Step 5: Check Database Mappings

If related to database:
- Database column/field names in code
- Query expressions and ORM mappings
- Index key definitions
- Data migration requirements

### Step 6: Perform Rename

Execute changes in this order:
1. Update the definition/declaration
2. Update all import statements
3. Update all direct usages
4. Update string literals (dict keys, API fields)
5. Update configuration files
6. Update documentation
7. Update tests

### Step 7: Verify No Orphans

```bash
# Ensure old name is completely gone (except comments explaining the change)
rg -n "\b{old_name}\b" --type py --type ts
```

### Step 8: Run Validation

- Run linter: `ruff check` / `eslint`
- Run type checker: `mypy --strict` / `tsc --noEmit`
- Run affected tests: `pytest -k {old_name}`

## Common Pitfalls

1. **Dictionary keys in strings** — most common miss
2. **Serialized field names** — API contracts break silently
3. **Environment variable names** — config mismatches
4. **Database attributes** — data becomes inaccessible
5. **Log messages** — debugging confusion

## Output

```
Renamed: {old_name} → {new_name}
Files modified: X
Occurrences updated: Y

Changes by category:
- Code references: N
- String literals: N
- Config files: N
- Documentation: N
- Tests: N

Verification:
- [ ] Linting passed
- [ ] Type checking passed
- [ ] Tests passed
```

