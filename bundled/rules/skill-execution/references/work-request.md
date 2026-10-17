# Neutral work requests and returned results

Work requests describe what must happen. The executing actor decides who and how, using the declared installed catalog and the current client's equipped actors. No request binds a catalog actor ID, model, tool name or dispatch API. Relevant skill IDs are procedural dependencies and selection criteria.

Each request has:

| Field | Meaning |
| --- | --- |
| id | Stable request identifier, reused while tracking this work. |
| goal | Concrete desired outcome. |
| skills | Applicable procedural skill IDs; these do not spawn actors. |
| input | Complete task data or authorized paths; avoid hidden conversation dependencies. |
| scope | Object with read/write/execute path or resource boundaries. Empty write scope is read-only. |
| operations | Necessary capabilities, such as read-source, search-source, inspect-history, edit-source, manage-packages, run-check, review-security or query-structure. Labels describe actions; they are not API identifiers or a closed catalog. |
| restrictions | Explicit safety, authority, environment and ownership constraints. |
| depends_on | IDs whose accepted results are prerequisites; cycles or unsatisfied dependencies block readiness. |
| expected_output | Required artifacts and evidence for the next step. |
| acceptance_criteria | Observable completion checks, including mandatory validation. |

The [request schema](<work-request.schema.json>) specifies this reusable shape. Inputs may include prior results: `id`, `status` (`completed`, `partial`, `failed`, `blocked`), `artifacts`, `evidence`, and `blockers`. Evidence must describe actual observations/checks and outcomes; transport success or a worker status alone is insufficient.

Workflow output contains `status` (`needs_work`, `complete`, `blocked`), `work_requests`, `completed`, and `blockers`. Return only ready requests in the active phase/tier; report dependent pending work separately in blockers or progress context. Emit prerequisite evidence requests first when a supplied plan path has not been read. Preserve stable IDs and consume accepted prior results to avoid repeated work. `complete` requires every acceptance criterion and required check to be supported; otherwise return precise missing work or blockers.

An ordinary procedure can return its normal deliverable alongside remaining `work_requests` and blockers. Empty requests mean no further work is identified, not that unavailable checks passed. Actor choice, exact tool binding, delegation/waits, integration, and permissions belong to actors and their collaboration rule.

## Returning work to a caller

When an actor cannot finish assigned work, return its existing request `id` and `status` (`partial` or `blocked`), completed artifacts, actual check evidence, changed paths, unresolved assumptions, and blockers. Add one or more ready `work_requests` in the schema above for the remaining work; keep stable IDs and include full input or authorized paths, scope, ownership, prerequisites, and acceptance criteria. State the needed capability in `operations` rather than naming an agent or a tool. A result with no remaining request is not a claim that missing checks passed.

The direct caller owns the next routing decision. Recheck the current workspace and conflicting writes, accept completed evidence, and send ready work to an equipped sibling within the available delegation depth. If dispatch is unavailable, return the same request and evidence to your caller. Do not create a new ID for unchanged work or bounce it between actors without progress. Only a user decision or approval, not routine actor selection, should interrupt the workflow.
