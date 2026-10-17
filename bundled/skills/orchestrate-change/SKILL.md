---
name: orchestrate-change
description: Turn an authorized change request into implemented and verified work.
keywords:
  - implementation
  - planning
  - delegation
dependencies: &a1
  - analyze-and-plan
  - execute-plan
  - validate
  - change-audit
input_schema:
  type: object
  properties:
    change_request:
      type: string
      description: Authorized implementation goal.
    repository_path:
      type: string
      description: Repository root.
    acceptance_criteria:
      type: string
      description: Observable requirements and verification.
    results:
      type: array
      description: Prior neutral request results with stable IDs, artifacts, actual evidence and blockers.
      items:
        type: object
        properties:
          id:
            type: string
          status:
            type: string
            enum:
              - completed
              - partial
              - failed
              - blocked
          artifacts:
            type: array
            items:
              type: string
          evidence:
            type: array
            items:
              type: object
          blockers:
            type: array
            items:
              type: string
        required:
          - id
          - status
          - artifacts
          - evidence
          - blockers
  required:
    - change_request
skills: *a1
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---
# Advance an authorized repository change

## Input

An authorized change goal, repository path, acceptance criteria, and accumulated plan/work results when available.

## Boundaries

Return phased work requirements and evaluate supplied evidence. Execution, actor selection, tool binding and integration are handled by the applying actor within its permissions.

## Procedure

1. Extract the goal, scope and acceptance. If implementation dependencies are uncertain, return a planning request using `analyze-and-plan` with repository, constraints and required evidence; accept its concrete plan before execution work.
2. Apply `execute-plan` to derive dependency-ordered ready requests. Include exact contracts, ownership and expected deliverables for implementation, tests, packages and documentation. Independent work can be marked parallel-ready only when inputs and write scopes do not overlap.
3. Consume returned results and identify interface conflicts or integration gaps. Return focused reconciliation requests with the affected contracts and artifacts; preserve other contributors' changes.
4. Once execution results are integrated, return required type/lint/build/behavior verification using `validate` and scoped documentation/test reconciliation using `change-audit`. Independent checks may be ready together; requests requiring corrected implementation wait for it.
5. Compare evidence with every acceptance criterion. Return scoped correction requests for observed failures, then recheck affected behavior before completing the [change report](templates/change-report.md).

## Output

A phased status, next neutral work requests, accepted artifacts/check evidence and unresolved criteria. Planning may be abbreviated for a fully understood small change; verification and reporting remain required. Never describe work requests or unsupported completion claims as working implementation.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
