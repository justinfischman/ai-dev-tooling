---
name: safe-extract-function
description: "Safely extract a code block into a new typed function with tests"
keywords: ["extract","functions","refactor"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Safe Extract Function

Safely extract a block of code into a new reusable function.

## Required Input

1. **Code block**: The code to extract (line range or selection)
2. **New function name**: What to call the new function
3. **Target location**: Same file, or move to a module?

## Execution Steps

### Step 1: Analyze the Code Block

Identify:
- **Inputs**: Variables used but defined outside the block
- **Outputs**: Variables defined in block and used after
- **Side effects**: I/O, state mutations, API calls

### Step 2: Determine Function Signature

Read [example 1](references/examples.md#example-1) for this pattern.

### Step 3: Check for Hidden Dependencies

Read [example 2](references/examples.md#example-2) for this pattern.

If present, pass them as explicit parameters.

### Step 4: Create the Function

Adapt the signature and docstring; replace the illustrative body with the real implementation. Read [function-blueprint.md](templates/function-blueprint.md).

### Step 5: Replace Original Code

Read [example 3](references/examples.md#example-3) for this pattern.

### Step 6: Consider Placement

- **Same file**: Only used here
- **Module**: Could be reused within the package
- **Shared module**: Genuinely reused across services

### Step 7: Handle Multiple Outputs

Prefer a typed dataclass over tuples for multiple returns:
Read [example 4](references/examples.md#example-4) for this pattern.

### Step 8: Add Tests

Read [example 5](references/examples.md#example-5) for this pattern.

### Step 9: Verify Behavior

```bash
pytest {original_test_file}
pytest {new_test_file}
mypy {modified_files}
```

## Checklist

Check the completion criteria before reporting success. Use [checklist.md](references/checklist.md).

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
