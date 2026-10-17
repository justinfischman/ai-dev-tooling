---
name: safe-rename-symbol
description: Safely rename a variable, function, class, or constant across the entire codebase
keywords:
  - rename
  - symbols
  - contracts
input_schema:
  type: object
  properties:
    current_name:
      type: string
      description: Existing symbol.
    new_name:
      type: string
      description: Replacement name.
    scope:
      type: string
      description: Definition and consumer search scope.
  required:
    - current_name
    - new_name
    - scope
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Safe Rename Symbol

## Input

- **current_name**: Existing symbol.
- **new_name**: Replacement name.
- **scope**: Definition and consumer search scope.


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

Classify usage before choosing replacements. Read [occurrence-types.md](references/occurrence-types.md).

### Step 3: Check for Hardcoded Dictionary Keys

**CRITICAL**: Dictionary keys are often missed. Search specifically:

Read [example 1](references/examples.md#example-1) for this pattern.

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

Check serialized keys, database fields, environment variables, and logs. Read [pitfalls.md](references/pitfalls.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read/search definitions, imports, direct/string references, serialized contracts, database mappings, configuration, docs, and tests. Apply coordinated assigned replacements and verify remaining references, types, and behavior; preserve explicitly stable public names.

Command snippets are implementation/validation examples; the acting agent selects permitted execution. Required checks and observed outcomes remain mandatory.
