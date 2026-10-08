---
name: orchestrate-change
description: "Coordinate a code change through planning, implementation specialists and validation; never use file tools directly."
keywords: ["implementation","planning","delegation"]
dependencies: ["analyze-and-plan", "change-audit", "execute-plan", "validate", "write-code"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Orchestrate Change

## Hard Rule

**Never use file-reading, writing, editing, shell, or any other file I/O capability directly, regardless of its client name.**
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

- **No** → send all through the advertised parallel delegation mechanism when supported
- **Yes** → send the blocking agent first, wait for the result, then dispatch dependents


Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
