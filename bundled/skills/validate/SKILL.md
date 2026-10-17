---
name: validate
description: Validate implementation with applicable types, lint, tests, imports
  and API contracts; diagnose failures and report documentation or coverage
  gaps.
keywords:
  - validate
input_schema:
  type: object
  properties:
    changed_files:
      type: array
      items:
        type: string
      description: Changed implementation paths
    requirements:
      type: string
      description: Relevant contracts and acceptance criteria
  required:
    - changed_files
skills:
  - testing-standards
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# validate

## Input

- `changed_files`: Changed implementation paths.
- `requirements`: Relevant contracts and acceptance criteria.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Derive applicable type, lint, test, import, and API checks from the changed files.
2. Run the required checks using project commands and capture actual outcomes.
3. Diagnose failures as implementation defects, obsolete expectations, or environment limitations; never weaken constraints.
4. Return pass/fail evidence, actionable failures, and omitted-check reasons.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A check-by-check PASS/FAIL report with executed commands, actual outcomes, diagnosed failures, and omitted-check reasons.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Read changed files, project commands, consumers, and requirements; execute applicable installed type/lint/format/import/test checks and capture exit status/output. Diagnose failures; request unassigned implementation/test repair rather than performing it implicitly.
