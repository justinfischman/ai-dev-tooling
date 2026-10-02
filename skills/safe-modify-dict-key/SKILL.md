---
name: safe-modify-dict-key
description: "Safely add, remove, or rename a dictionary key — catches string-based usages missed by IDEs"
keywords: ["dictionary","serialization","migration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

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

Read and follow [instructions](references/task-execution-steps.md) before this phase.

## Output

Fill the result with observed changes and verification. Use [result.md](templates/result.md).
