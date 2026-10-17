---
name: review-test-coverage
description: Review acceptance coverage and regression evidence without editing tests.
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
skills: [testing-standards, read-files]
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# review-test-coverage

## Input

A scoped target and its applicable criteria, project context, and available evidence.

## Restrictions

Remain read-only. Specify the scoped evidence and any required validation work; the acting agent selects permitted operations under `skill-execution`. Applying a skill does not expand authority.

## Procedure

1. Map acceptance criteria and changed behavior to tests or other appropriate verification. Check required test types and explicitly supplied per-file or overall coverage thresholds.
2. For reproducible bugs, verify the regression case captures the original failure and distinguishes before/after behavior. For refactors, check existing behavior and test results remain consistent.
3. Inspect assertions, naming, fixtures, mocking boundaries, error cases and integration coverage against project conventions. Distinguish meaningful behavior tests from implementation mirrors.
4. Report missing or weak verification with precise cases to add; unknown or unrun coverage is not passing coverage. Do not edit tests during this review.

## Expected output

A criterion-to-evidence review with prioritized findings, inspected paths or symbols, concrete corrective actions, actual checks, and uncertainty. Distinguish blocking required criteria from optional improvements; do not infer success from missing evidence.


## Work requirements

Read implementation, criteria, tests, and available results; assess behavior, regression cases, assertions, fixtures, and supplied thresholds. Return precise missing verification without editing tests.
