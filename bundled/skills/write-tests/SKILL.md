---
name: write-tests
description: Write behavior-focused unit, integration or regression tests from
  implementation and acceptance criteria; match existing test conventions.
keywords:
  - write
  - tests
input_schema:
  type: object
  properties:
    implementation_file:
      type: string
      description: Source to test
    test_type:
      type: string
      description: unit, integration, e2e, or regression
    criteria:
      type: string
      description: Observable acceptance criteria or bug reproduction
  required:
    - implementation_file
skills:
  - testing-standards
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# write-tests

## Input

- `implementation_file`: Source to test.
- `test_type`: unit, integration, e2e, or regression.
- `criteria`: Observable acceptance criteria or bug reproduction.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read implementation signatures and acceptance criteria, then inspect existing test conventions.
2. Choose observable happy-path, boundary, failure, and regression cases before writing.
3. Write complete behavior-focused tests, mocking only genuine external boundaries.
4. Run the relevant tests and return coverage, results, and any remaining gaps.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Complete test files, behavior-to-test coverage, actual test outcomes, and remaining regression or boundary gaps.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read signatures, criteria, failures, and existing conventions; create/edit assigned tests and fixtures; execute relevant test/check commands and inspect results. Implementation fixes and external test infrastructure are separate owned work.
