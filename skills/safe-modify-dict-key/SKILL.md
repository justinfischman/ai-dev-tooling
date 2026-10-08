---
name: safe-modify-dict-key
description: "Safely add, remove, or rename a dictionary key — catches string-based usages missed by IDEs"
keywords: ["dictionary","serialization","migration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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
