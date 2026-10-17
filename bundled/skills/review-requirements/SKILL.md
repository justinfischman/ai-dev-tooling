---
name: review-requirements
description: Verify scope, acceptance criteria, and complete bug resolution.
keywords: [review, evidence]
input_schema:
  type: object
  properties:
    target:
      type: string
      description: Scoped plan, change, files, or behavior to review.
    criteria:
      type: string
      description: Requirements, constraints, workload, and supplied evidence.
  required: [target]
skills: [read-files, trace-dependencies]
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# review-requirements

## Input

A scoped target and its applicable criteria, project context, and available evidence.

## Restrictions

Remain read-only. Specify the scoped evidence and any required validation work; the acting agent selects permitted operations under `skill-execution`. Applying a skill does not expand authority.

## Procedure

1. Map every supplied requirement and acceptance criterion to a plan step or implemented behavior and its verification evidence; mark unmet, unverified, and out-of-scope work explicitly.
2. Check business constraints, overlapping file ownership, priority conflicts, and declared breaking changes. Separate user requirements from assumptions and avoid expanding scope.
3. For bugs, compare expected/actual behavior, reproduction, root cause, fix scope, and affected consumers. Check a meaningful regression test fails before and passes after when reproducible; trace the introducing change when evidence is available.
4. Report missing criteria, collateral regressions, and exact corrective actions. A plan or completion label does not establish a fix.

## Expected output

A criterion-to-evidence review with prioritized findings, inspected paths or symbols, concrete corrective actions, actual checks, and uncertainty. Distinguish blocking required criteria from optional improvements; do not infer success from missing evidence.


## Work requirements

Inspect criteria, plan/implementation, reproduction, and regression evidence; trace affected consumers. Return fulfilled/missing/unverified criteria without widening scope or editing source.
