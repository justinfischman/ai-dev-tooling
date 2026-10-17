---
name: change-audit
description: Audit documentation and tests after code changes; update in-scope
  stale files, run tests and report other staleness.
keywords:
  - change
  - audit
input_schema:
  type: object
  properties:
    changed_files:
      type: array
      items:
        type: string
      description: Changed implementation paths
    change_summary:
      type: string
      description: Description of completed changes
  required:
    - changed_files
skills:
  - testing-standards
  - read-files
  - search-code
  - update-docs
  - write-tests
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# change-audit

## Input

- `changed_files`: Changed implementation paths.
- `change_summary`: Description of completed changes.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Map changed code to its documentation and test consumers.
2. Gather implementation changes, documentation, and tests independently where parallel investigation is authorized.
3. Update only in-scope stale documentation and missing or obsolete behavioral tests.
4. Run relevant checks and return changes, coverage, test results, and unrelated staleness.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Scoped documentation and test changes, coverage and validation results, plus reported unrelated staleness.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Read/search implementation, documentation, and test consumers; edit only assigned stale guidance/tests; execute relevant existing checks and inspect results. Return separate work for repairs outside scope; preserve independent analysis and dependent verification ordering.
