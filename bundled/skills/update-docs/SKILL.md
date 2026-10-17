---
name: update-docs
description: Update only stale documentation affected by code changes; verify
  against implementation and report remaining staleness.
keywords:
  - update
  - docs
input_schema:
  type: object
  properties:
    change_summary:
      type: string
      description: Implementation behavior changes
    implementation_files:
      type: array
      items:
        type: string
      description: Changed implementation paths
    doc_files:
      type: array
      items:
        type: string
      description: Documentation paths to update
  required:
    - change_summary
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# update-docs

## Input

- `change_summary`: Implementation behavior changes.
- `implementation_files`: Changed implementation paths.
- `doc_files`: Documentation paths to update.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read the requested documents and changed implementation before proposing edits.
2. Identify statements, examples, signatures, and links that have become stale.
3. Edit only contradicted or missing content using actual implementation contracts and the existing style.
4. Return changed sections, verified examples, and out-of-scope staleness.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Updated documentation sections and examples, files changed, verified implementation references, and out-of-scope staleness.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read complete assigned documents and changed implementation, search examples/references, edit only stale sections/docstrings, and verify examples/links with appropriate checks. Preserve accurate guidance; no executable behavior changes.
