---
name: validate-plan
description: Review an implementation plan for completeness, dependency
  ordering, tests, docs and risks; return READY or specific revisions.
keywords:
  - validate
  - plan
input_schema:
  type: object
  properties:
    plan:
      type: string
      description: Complete inline plan or readable plan path
    requirements:
      type: string
      description: Acceptance criteria and scope boundaries
  required:
    - plan
skills:
  - testing-standards
  - software-engineering-patterns
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# validate-plan

## Input

- `plan`: Complete inline plan or readable plan path.
- `requirements`: Acceptance criteria and scope boundaries.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read the complete plan and its stated requirements.
2. Check completeness of implementation, imports, dependencies, tests, documentation, and verification steps.
3. Verify each dependency exists before its consuming step and identify missing consumers or ambiguous scope.
4. Return READY only when actionable; otherwise list precise revisions and their impact.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

READY or NEEDS_REVISION with specific omissions, ordering corrections, scope ambiguity, and required validation changes.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Inspect the supplied plan, acceptance criteria, dependency ordering, consumers, tests, documentation, and verification. Return READY or specific revisions; saving or executing a plan is separate work.
