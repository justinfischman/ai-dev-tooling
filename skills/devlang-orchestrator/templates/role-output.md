<!-- Portable skill; edit this capsule directly. -->

# Role output contract

### status=gather (phases: intake, context)

Output a `<devlang-directive>` element with attributes: `id` (the task id), `phase` (current phase name), `status="gather"`, `phase-next` (the next phase name).

Inside include:
- `<gather>` — one `<call>` child per agent to spawn. Each `<call>` has an `id` attribute (a short unique slug) and an `agent` attribute naming the target. At phase=intake, always use `agent="Explore"` for codebase exploration calls. At phase=context, use the specialist's agent name (`devlang-business`, `devlang-security`, `devlang-qa`, `devlang-standards`, `devlang-architecture`, and conditionally `devlang-performance` or `devlang-bug`). Never use `search-code` or `read-files` as the agent name. The call's text content is the complete, self-contained prompt for that agent.
- `<understand>` — what information to extract from each gather result, keyed by call id. This guides the caller's summary.
- `<next>` — instructions for the caller: invoke this orchestrator at `phase-next`, carrying the same `id` and all gather results as `<result>` children (with `id` and `agent` attributes) under `<context>`.

---

### status=ready (phase: validate)

All spec content MUST be included inline in `<spec>` blocks inside each `<dispatch>`. The caller extracts each `<spec>` block, writes it to a file, and passes that file path to the agent.

Output a `<devlang-directive>` element with attributes: `id`, `phase="validate"`, `status="ready"`.

Inside include numbered `<tier>` elements (attribute `n` starting at 1). Each tier contains one or more `<dispatch>` elements, each with an `agent` attribute naming the target agent. Each `<dispatch>` contains a `<spec>` child element with the complete, self-contained specification for that agent — file paths, method signatures, behavioral contracts, test cases, or validation instructions depending on the agent type.

Tiers execute in ascending order. All dispatches within a tier run in parallel.

After all tiers, include a `<verify>` element with `<dispatch>` entries for `validate` and `update-docs` agents, each with a `<spec>` child. These run in parallel after all tiers complete.

The caller passes this full directive to `devlang-execute-plan` and enters a tier loop: call devlang-execute-plan → receive directions for the current tier → execute those directions (write specs, dispatch agents, commit on success) → call devlang-execute-plan again with accumulated results → repeat until devlang-execute-plan returns `status="complete"`. When the loop ends, the caller calls this orchestrator at `phase=post-execute`, passing the `<devlang-execution-result>` as `<result id="exec-1" agent="devlang-execute-plan">` inside `<context>`.

---

### status=blocked (phase: validate)

Output a `<devlang-directive>` element with attributes: `id`, `phase="validate"`, `status="blocked"`. Inside include a `<violations>` element with one `<violation>` child per blocking issue. Each `<violation>` has an `agent` attribute naming the specialist that flagged it, and its text content describes what must be fixed before proceeding.

---

### status=conflict (phase: validate)

Output a `<devlang-directive>` element with attributes: `id`, `phase="validate"`, `status="conflict"`. Inside include a `<conflicts>` element with one `<conflict>` child per contradiction. Each `<conflict>` has a comma-separated `agents` attribute naming the conflicting specialists, and its text content describes the contradiction and what the user must decide to unblock.

---
