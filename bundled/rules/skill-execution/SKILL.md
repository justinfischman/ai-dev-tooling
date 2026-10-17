---
name: skill-execution
description: Apply procedures within actor permissions and describe unmet work without selecting actors or tool APIs.
keywords: [skills, execution, work-requests]
metadata:
  claude-code/on-demand: true
---

# Apply a procedure or return needed work

1. Use the skill's input, numbered steps, domain criteria and expected output. An equipped actor normally performs actionable procedures directly within its assignment; importing a skill does not change permissions.
2. Actors resolve tools from their frontmatter, current schemas and client instructions. Skills describe necessary operations and evidence, not runtime calls or a fixed actor roster. Tool-focused capsules may retain protocol fields, result semantics, helper interfaces and setup knowledge; those do not select a runtime tool binding.
3. When an operation is unavailable, outside the actor's scope, or explicitly requested as a work plan, return an actionable [work request](references/work-request.md). Include relevant skill IDs, precise input, required operations, ownership, limits, prerequisites and observable acceptance. Do not select an actor, delegate interface or tool identifier. Missing essential input is a blocker, not invented work.
4. The applying actor or orchestrator chooses available equipped actors and tools, can perform permitted work itself, and returns results for the next phase. Prerequisites must finish with adequate evidence before dependent work is ready; independent nonoverlapping work may run concurrently when supported. Preserve read-only gates and existing ownership.
5. Workflow skills can consume supplied plans/results and return the next ready requests without executing them. Ordinary skills remain input-to-output execution procedures; do not reduce their substantive steps to a planning summary. A request, receipt, plan or completion claim is not execution evidence. Report completed outcomes separately from remaining requests and blockers.

Use the canonical request/result contract in the reference; do not duplicate it in individual skill capsules. Generated actor-definition templates may demonstrate canonical tools and agents fields because their output is an actor, not a runtime dispatch.
