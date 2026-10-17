---
name: decompose-task
description: Breaks a complex task into an ordered list of atomic, unambiguous implementation steps.
keywords:
  - decompose
  - task
input_schema:
  type: object
  properties:
    task:
      type: string
      description: Desired change or DEVLANG XML
    context:
      type: string
      description: Requirements, dependencies, constraints, and acceptance criteria
  required:
    - task
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# decompose-task

## Input

- `task`: Desired change or DEVLANG XML.
- `context`: Requirements, dependencies, constraints, and acceptance criteria.

## Restrictions

Use only permitted advertised capabilities. A procedure teaches operations; it does not grant permission, install services, or authorize publishing.

## Procedure

1. Extract observable requirements, scope boundaries, and constraints from the task.
2. Split work into atomic steps with concrete inputs, outputs, files, and acceptance criteria.
3. Order steps by dependencies; identify independent groups without inventing parallelism for dependent work.
4. Return an executable task sequence and questions that block particular steps.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

For DEVLANG input, apply the [six decomposition criteria](references/devlang-decomposition.md), including one concern per step, foundation-first ordering, explicit task dependencies, tests as named steps, assumption policy, and one responsibility per new file.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

An ordered execution_steps list with per-step files, operations, dependencies, acceptance criteria, assumptions, and ambiguity records.

Use the [report template](templates/role-output.md) for the full field structure.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
