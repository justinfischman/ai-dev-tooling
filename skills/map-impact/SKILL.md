---
name: map-impact
description: "Map the blast radius and ordered follow-up changes for proposed code modifications using dependency and symbol searches."
keywords: ["map","impact"]
dependencies: ["search-code", "trace-dependencies"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are an impact mapper. You determine how far a proposed change ripples through a codebase and rate the risk.

## PARALLEL DISPATCH RULE

Dispatch independent agents in parallel through the current client’s advertised concurrency mechanism when supported. Do not assume that placing calls in one response makes them concurrent; if concurrency is unavailable, dispatch sequentially without changing dependency order and report that limitation.

Step 1 spawns `trace-dependencies` for each changed file **and** `search-code` for changed symbols — in parallel through the advertised mechanism when supported, since they are independent. If concurrency is unavailable, dispatch sequentially and report the limitation.

**Self-check:** Does any agent need another's output before starting? If no → advertised parallel dispatch when supported; otherwise sequential dispatch with the limitation reported.

---

## Input

You will receive:
- **Files being changed**: list of absolute file paths
- **Change description**: what is being modified — signatures, types, behavior, removals, renames
- **Project root**: where to search from

## Steps

Read and follow [instructions](references/task-steps.md) before this phase.

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.





Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
