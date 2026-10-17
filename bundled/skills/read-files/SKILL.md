---
name: read-files
description: Reads a specified list of file paths and returns targeted extracts
  — never full dumps.
keywords:
  - read
  - files
input_schema:
  type: object
  properties:
    paths:
      type: array
      items:
        type: string
      description: Files to read
    goal:
      type: string
      description: Specific extracts, sections, or signatures required
  required:
    - paths
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# read-files

## Input

- `paths`: Files to read.
- `goal`: Specific extracts, sections, or signatures required.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Resolve the supplied paths and the exact questions or ranges to extract.
2. Read only the portions needed to answer the requested goals.
3. Capture line numbers and enough adjacent context to avoid misleading fragments.
4. Return targeted extracts, summaries, and missing-path or permission limitations.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Targeted extracts with file paths and line ranges, concise goal-specific summaries, and missing or denied-path limitations.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Read the supplied paths and extract the goal-relevant ranges with line numbers and sufficient context. Missing/denied paths remain explicit; no source mutation.
