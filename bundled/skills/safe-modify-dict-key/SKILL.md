---
name: safe-modify-dict-key
description: Safely add, remove, or rename a dictionary key — catches string-based
  usages missed by IDEs
keywords:
  - dictionary
  - serialization
  - migration
input_schema:
  type: object
  properties:
    operation:
      type: string
      description: Add, remove, or rename.
    current_key:
      type: string
      description: Existing key for rename or remove.
    new_key:
      type: string
      description: New key for add or rename.
    context:
      type: string
      description: Dictionary/model and API, database, or configuration consumers.
  required:
    - operation
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Safe Modify Dictionary Key

Safely modify dictionary keys, especially those used in API contracts, database items, or config.

## Input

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

1. Trace the key through producers, readers, serialized contracts, stored data, and configuration.
2. Follow [the migration steps](references/task-execution-steps.md) to update all consumers and handle compatibility.
3. Verify representative data and affected tests before reporting the result.

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read/search producers/readers and string keys across API, storage, validation, configuration, and tests. Edit assigned consumers with a justified compatibility strategy; verify representative data. Persistent-data migration is separate authorized work.
