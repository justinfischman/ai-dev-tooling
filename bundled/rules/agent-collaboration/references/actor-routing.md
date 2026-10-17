# Choose an equipped executor

Read the neutral work request first. Match required skill knowledge, resources, operations, ownership and permission limits against available actor definitions and current tool availability. The following catalog is a default guide, not a dependency inside a skill or a mandatory runtime roster. Use an equivalent equipped actor when available; a role name alone proves neither knowledge nor permission. Ordinary procedures may be applied directly by an equipped caller. A coordinating actor without direct project I/O obtains that evidence from other actors.

| Work requirement | Default catalog choices |
| --- | --- |
| scoped source evidence / consumer impact | code-repository-analyzer |
| justified plan / decomposition | change-planner |
| phased work coordination | change-coordinator |
| precise implementation / safe restructuring | software-engineer |
| test and fixture work | test-engineer |
| documentation reconciliation | documentation-maintainer |
| package/lockfile compatibility work | dependency-maintainer |
| implementation verification / independent review | code-reviewer |
| trust-boundary review | security-auditor |
| component/data-flow review | architecture-reviewer |
| workload/performance review | performance-reviewer |
| requirement/bug acceptance review | requirements-reviewer |
| definition/advisor authoring | agent-author |
| scoped graph positive/verified/exhaustive evidence | codebase-graph-scout / codebase-graph-analyzer / codebase-graph-auditor |
| local artifact work outside a specialized responsibility | general-purpose |

Pass complete bounded inputs, requested skills, ownership, restrictions, prerequisites and expected evidence. Verify the chosen actor's tool schema access and restrictions independently; an imported skill does not grant authority. Resolve overlapping writes and keep independent ready tasks parallel when supported. Wait for required outputs, inspect artifacts/checks, and return accepted neutral results to the workflow. No self or ancestor-task recursion; no implementation by a coordinator missing direct I/O authority. Missing essential capability leaves explicit work or blockers, never an invented success.
