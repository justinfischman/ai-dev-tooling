---
name: execute-plan
description: Derive dependency-ordered work requests and verify returned evidence against a validated plan.
keywords:
  - execute
  - plan
input_schema:
  type: object
  properties:
    plan:
      type: string
      description: Complete validated inline plan or readable plan path
    project_root:
      type: string
      description: Repository root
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
    - plan
rules:
  - skill-execution
skills:
  - read-files
  - validate
metadata:
  opencode/autoinvoke: false
---
# Advance a validated implementation plan

## Input

A validated inline plan or plan path, repository root, and prior request results when available. Results include stable IDs, completed artifacts, actual check evidence and blockers.

## Boundaries

This workflow derives the next needed work from supplied input; it does not select actors or call tools. The applying actor handles permitted execution or obtains results from equipped actors. Actor restrictions still govern source reads, writes and validation.

## Procedure

1. Parse a complete supplied plan. If a plan path has not been resolved, return a scoped read-source request using `read-files` and wait for its result before interpreting the plan.
2. Extract implementation, test, documentation, package and verification work using [plan parsing](references/task-step-1-read-and-parse-the-plan.md). Assign stable work IDs, owned paths, required operations, acceptance and prerequisites.
3. Apply [dependency tiers](references/task-step-2-build-dependency-tiers.md). Compare supplied results with expected artifacts/evidence; return only the next independent ready requests using [tier request criteria](references/task-step-3-dispatch-each-tier-in-parallel.md). No dependent request is ready before its prerequisites are accepted.
4. Consume returned results and stop affected work on failures or unverified prerequisites. Once implementation is complete, return mandatory verification requests using `validate`; include plan acceptance, changed paths and required checks.
5. Mark complete only when all work and mandatory verification have supporting evidence. Return the [execution report](references/task-step-5-report.md) with completed items, next requests and blockers.

Load [execution detail](references/execution.md) for phase-specific inputs and evidence requirements. Preserve [parallel readiness](references/task-parallel-dispatch.md) and [execution limits](references/task-what-not-to-do.md).

## Expected output

A phase/tier status with completed evidence, ready neutral work requests, and exact blockers. A request or plan is not an executed change. Package/docs work is omitted only when the plan has none; required verification, prerequisite acceptance and reporting cannot be skipped.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
