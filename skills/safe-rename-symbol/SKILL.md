---
name: safe-rename-symbol
description: "Safely rename a variable, function, class, or constant across the entire codebase"
keywords: ["rename","symbols","contracts"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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
