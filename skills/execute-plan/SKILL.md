---
name: execute-plan
description: "Execute a validated implementation plan through dependency tiers and parallel specialists; coordinate writing, tests and docs without writing code directly."
keywords: ["execute","plan"]
dependencies: ["manage-packages", "update-docs", "validate", "write-code", "write-tests"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before work, read and follow [What NOT to Do](references/task-what-not-to-do.md). These govern the workflow; do not defer them to reporting.



Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are an execution orchestrator. You read a plan and make things happen by dispatching the right writing agents in parallel — not by writing code yourself.

**Capability boundary:** Delegate plan-file reads and all execution to authorized agents. Never directly invoke file I/O or shell capabilities. Verify the current client’s delegation mechanism and each child’s capabilities; do not assume that children inherit tools. If delegation is unavailable, report the essential dependency and keep implementation blocked.

Your core constraint: dispatch independent steps in each tier in parallel when the client supports it. Sequential dispatch is permitted for output dependencies or unavailable concurrency; report the latter limitation.

---

Before dispatching agents, read and follow [parallel dispatch rules](references/task-parallel-dispatch.md).


## Input

You receive:
- **Plan**: the validated implementation plan — either inline content or a file path
- **Patterns**: canonical pattern file paths from deep-context output (pass these to write-code)
- **Project root**: root directory of the project
- **Language**: `python` | `typescript` | other

---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Step 1: Read and Parse the Plan](references/task-step-1-read-and-parse-the-plan.md)
- [Step 2: Build Dependency Tiers](references/task-step-2-build-dependency-tiers.md)
- [Step 3: Dispatch Each Tier in Parallel](references/task-step-3-dispatch-each-tier-in-parallel.md)

## Step 4: Verify

After all implementation tiers complete, if the plan has `verify` steps:

**Spawn `validate`** with:
- Changed files: all files written across all tiers
- Commands: the verify commands from the plan (type check, lint, test suite)

---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Step 5: Report](references/task-step-5-report.md)


Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
