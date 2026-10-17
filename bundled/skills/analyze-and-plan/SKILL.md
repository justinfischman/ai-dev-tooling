---
name: analyze-and-plan
description: Produce a source-backed implementation plan from a change request.
keywords:
  - analyze
  - and
  - plan
dependencies: &a1
  - deep-context
  - impact-check
  - decompose-task
  - validate-plan
input_schema:
  type: object
  properties:
    change_request:
      type: string
      description: Requested behavior and reason for the change.
    repository_path:
      type: string
      description: Repository root.
    constraints:
      type: string
      description: Compatibility and implementation constraints.
  required:
    - change_request
skills: *a1
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Plan a repository change

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Follow [planning guidance](references/task-guidelines-always-follow.md) and [investigation detail](references/task-standard-work-flow-what-it-always-does-when-invoked.md). Extract the goal, acceptance criteria, authorized scope, compatibility requirements, and constraints from the request. Separate observations from assumptions.
2. Apply `deep-context` to inspect affected entrypoints, interfaces, representative implementations, callers, tests, and documentation. Follow dependencies outward until the public impact is explained; record paths and symbols.
3. Apply `impact-check` to identify consumer and compatibility risks. Compare feasible approaches against existing patterns, maintenance cost, and migration risk. Select an approach and state why alternatives were rejected.
4. Apply `decompose-task` to decompose the change into owned steps with inputs, deliverables, prerequisites, verification, and rollback or recovery for risky operations. Independent steps may be grouped in parallel; dependent steps must wait.
5. Apply `validate-plan` to check the proposed plan against every acceptance criterion and unresolved assumption. Use [the plan template](templates/implementation-plan.md), then report [the planning result](templates/role-output.md).

## Output

A concrete ordered implementation plan with evidence, risks, acceptance checks, and unresolved decisions. Planning does not authorize implementation.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
