---
name: safe-change-function-signature
description: "Safely modify a function's parameters or return type, updating all call sites"
keywords: ["signature","api","callers"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Safe Change Function Signature

Safely change a function's signature (parameters, return type, defaults) while updating all call sites.

## Required Input

Ask the user for:
1. **Function name**: The function to modify
2. **File location**: Where it's defined
3. **Change type**: add/remove/rename parameter, change type, change return type
4. **Details**: Specifics of the change

## Execution Steps

### Step 1: Analyze Current Signature

Document the current function definition and all its call sites.

### Step 2: Find All Call Sites

```bash
rg -n "{function_name}\(" --type py
rg -n "from .* import.*{function_name}"
```

### Step 3: Categorize Call Patterns

Check positional, keyword, mixed, and unpacked consumers. Read [call-patterns.md](references/call-patterns.md).

### Step 4: Check Interface Implementations

If this is a base class or protocol method:
```bash
rg -n "def {function_name}\(" --type py
```

Ensure all implementations are updated consistently.

### Step 5: Check for Mocks and Test Fixtures

```bash
rg -n "mock.*{function_name}" --type py
rg -n "patch.*{function_name}" --type py
```

### Step 6: Plan the Migration

- **Adding a parameter**: Add with default value if possible (backward compatible)
- **Removing a parameter**: Check no call site passes it
- **Renaming a parameter**: Update all keyword argument usages
- **Changing types**: Update all call sites + consumers of return value

### Step 7: Execute Changes

Order of operations:
1. Update the function definition
2. Update all call sites (same file → same package → external packages)
3. Update interface definitions (base classes, protocols)
4. Update all implementations
5. Update test mocks and fixtures
6. Update type hints throughout
7. Update documentation

### Step 8: Handle Breaking Changes

If this is a breaking change, use a deprecation wrapper:
Read [example 1](references/examples.md#example-1) for this pattern.

### Step 9: Verify Type Safety

```bash
mypy {affected_files}
```

### Step 10: Run Tests

```bash
pytest -k "{function_name}"
pytest {affected_test_files}
```

## Common Pitfalls

Check silent default changes and interface or API contract breaks. Read [pitfalls.md](references/pitfalls.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
