---
name: handle-general-task
description: Handle ambiguous or cross-domain tasks when no specialized role
  fits; use available tools and report concise findings.
keywords:
  - handle
  - general
  - task
input_schema:
  type: object
  properties:
    task:
      type: string
      description: Requested outcome
    context:
      type: string
      description: Available context and authorized scope
  required:
    - task
skills:
  - mcp-tool-discovery
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# handle-general-task

## Input

- `task`: Requested outcome.
- `context`: Available context and authorized scope.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Identify the user goal, authorized actions, available capabilities, and missing essential information.
2. Select the narrowest relevant task skills or specialist responsibilities; avoid unsupported assumptions.
3. Execute the authorized steps through the acting agent, or return unmet work requirements, and verify outcomes.
4. Return completed work, evidence, and any unresolved limits or next actions.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

The requested concrete result or artifact with completed operations, evidence, checks, and unresolved constraints.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Identify the task-specific operations and artifacts from the requested outcome. Apply an installed relevant procedure directly when permitted; return bounded work requirements for unavailable domain expertise, operations, or scope.
