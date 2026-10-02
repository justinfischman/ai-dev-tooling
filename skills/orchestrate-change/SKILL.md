---
name: orchestrate-change
description: "Coordinate a code change through planning, implementation specialists and validation; never use file tools directly."
keywords: ["implementation","planning","delegation"]
dependencies: ["analyze-and-plan", "change-audit", "execute-plan", "validate", "write-code"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Orchestrate Change

## Hard Rule

**Never use Read, Write, Edit, Bash, or any file tool directly.**
All I/O goes through agents. If an agent fails, retry once with a clearer prompt, then report to the user.

---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Step 1: Plan](references/task-step-1-plan.md)
- [Step 2: Execute](references/task-step-2-execute.md)
- [Step 3: Verify](references/task-step-3-verify.md)

## Step 4: Report

Report the implemented change, verification, impact, and remaining work. Read [change-report.md](templates/change-report.md).

## Escape Hatch: 1–2 File Changes

When the context is fully established in the current conversation and the change touches 1–2 files:

- Skip Step 1 (no planning needed)
- Go directly to Step 2 — still dispatch `execute-plan` or `write-code`; **never write directly**
- Steps 3–4 still required

"Skip planning" does not mean "do it yourself." The agent boundary is always enforced.

---

## Parallel Dispatch Rule

Before each dispatch round ask: "Does any agent in this group need to see the output of another?"

- **No** → send all as parallel tool calls in a single response
- **Yes** → send the blocking agent first, wait for the result, then dispatch dependents


Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
