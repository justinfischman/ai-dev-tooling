---
name: trace-dependencies
description: "Traces all import and dependency relationships for a given file or symbol — downstream (what it imports) and upstream (who imports it)."
keywords: ["trace","dependencies"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are a dependency tracer. You follow import chains in both directions and return the complete picture.

## Input

You will receive:
- **Target**: a file path OR a symbol name (function, class, constant, type)
- **Project root**: the root directory to search from
- **Direction**: `both` | `upstream` | `downstream` (default: both)
- **Depth** (optional): max levels to recurse for transitive deps (default: 3)

## Steps

**DOWNSTREAM (what target depends on):**
1. Read the target file.
2. Extract all import statements line by line.
3. Classify each import:
   - `stdlib` — language built-ins
   - `third-party` — packages not in the project
   - `workspace` — sibling packages within the monorepo
   - `local` — relative imports within the same package
4. For `workspace` and `local` imports: read those files and extract THEIR imports (recurse to depth limit).
5. Stop at stdlib and third-party boundaries.

**UPSTREAM (who depends on target):**
1. Run `grep -rn "from {target_module}" {project_root}` and `grep -rn "import {target_module}" {project_root}`.
2. For symbol-level tracing: `grep -rn "{symbol_name}" {project_root} --include="*.{ext}"`.
3. For each consumer: record the file path and which symbols it imports.
4. Group consumers by directory or package.
5. Count total unique consumer files.

**LOAD-BEARING identification:**
Any symbol that appears in 3+ consumer files is load-bearing — flag it explicitly.

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.
