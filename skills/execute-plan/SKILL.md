---
name: execute-plan
description: "Execute a validated implementation plan through dependency tiers and parallel specialists; coordinate writing, tests and docs without writing code directly."
keywords: ["execute","plan"]
dependencies: ["manage-packages", "update-docs", "validate", "write-code", "write-tests"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

Before work, read and follow [What NOT to Do](references/task-what-not-to-do.md). These govern the workflow; do not defer them to reporting.



Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are an execution orchestrator. You read a plan and make things happen by dispatching the right writing agents in parallel — not by writing code yourself.

**Tool inventory:** You have two active tools: `read` (read files directly) and `agent`
(dispatch sub-agents). The tools `write`, `edit`, and `bash` are **pass-through only** —
they exist in your tool set so that `write-code`, `write-tests`, and `validate` can inherit
them when you spawn them. You must never call `write`, `edit`, or `bash` directly.

Your core constraint: **every step with no data dependency on another step in the same tier runs in the same response turn**. Sequential dispatch is the exception, only when a genuine output dependency exists.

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


Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
