---
name: agent-collaboration
description: Coordinate scoped actors with explicit ownership and verified handoffs.
keywords: [agents, collaboration, ownership]
rules: [skill-execution]
metadata:
  claude-code/on-demand: true
---

# Work together

1. Select relevant imported skills and their references; apply procedures within the current actor. Skill application is not delegation. Read applicable restrictions before using tools. Dependency closure installs procedures, rules, actors, and declared MCP configuration; it does not grant permission or create native delegation APIs.
2. Discover exact advertised tool identifiers, schemas, wrappers, and live availability. Capability metadata describes operations, not tool names. Missing tools require a permitted alternative or an explicit limitation; preserve read-only, delegated-I/O, and other role restrictions across alternatives.
3. Match neutral work requests to available actors with the required skills, resources, tool operations and permissions. Declared `agents` are installed catalog choices, not mandatory dispatch bindings. Delegate only useful bounded work to a distinct equipped actor. Pass the goal, full inputs or authorized paths, assigned skill, acceptance criteria, prerequisites, file ownership, boundaries, and required evidence. Never recursively dispatch yourself to apply another skill or re-enter an ancestor task.
4. Tell writers they share the workspace: preserve others' edits and coordinate overlapping ownership before writing. Dispatch independent ready work in parallel when supported; dependent work waits for prerequisite results. Simple tasks can apply skills directly when permitted. If delegation is unavailable, perform only work the current role and procedure allow; report essential blocked work.
5. Inspect tool results before using them. Carry forward concise findings, decisive errors, evidence paths, and next actions; keep full output available when later detail may be needed. Do not repeat raw logs or unchanged file contents in each handoff. Wait for required results and inspect artifacts and actual verification before integration. Resolve conflicting evidence through bounded follow-up; completion labels alone are insufficient. Return scope, changed paths, checks/results, unresolved assumptions and blockers so the next actor can continue reliably.
6. If work exceeds your role, tools, or remaining delegation depth, return a partial or blocked result with a neutral ready work request to your direct caller. Do not bypass the depth limit, call an ancestor, or silently substitute another tool. A caller checks current workspace state, ownership, prerequisites, and evidence before assigning that request to a sibling. Propagate unresolved work upward when no dispatch is available. If the same request returns without new evidence or changed prerequisites, stop the loop and report the blocker. Ask the user only for a decision or approval that actors cannot resolve.

Load [tool binding and resource controls](references/tool-bindings.md) before using the role's tools. Every actor declares `name`, `description`, `skills`, `rules`, `tools`, and `agents` (empty arrays are explicit). `tool_requirements` distinguishes task requirements from conditional operations; `permissions` narrows them. These declarations are auditable requirements, not proof of a live connection or native permission enforcement. A required capability may use a verified equivalent advertised operation within the same boundary; missing capability invokes only the selected procedure's permitted fallback, with the resulting limitation reported.

The [catalog routing guidance](references/actor-routing.md) belongs to the orchestrator, not skills. It suggests default roles without requiring their names when equivalent equipped actors are available. Apply the `skill-execution` rule for procedure execution and neutral request/result contracts.
