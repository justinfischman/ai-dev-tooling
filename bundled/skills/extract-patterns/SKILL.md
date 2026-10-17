---
name: extract-patterns
description: Reads example files or a directory and extracts the coding
  conventions in use — naming, file structure, import ordering, error handling,
  logging, class shape, type patterns, and test style.
keywords:
  - extract
  - patterns
input_schema:
  type: object
  properties:
    paths:
      type: array
      items:
        type: string
      description: Representative source paths
    goal:
      type: string
      description: Conventions to extract
  required:
    - paths
skills:
  - software-engineering-patterns
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# extract-patterns

## Input

- `paths`: Representative source paths.
- `goal`: Conventions to extract.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read representative files for the requested language and area.
2. Compare naming, layout, imports, error handling, logging, interfaces, and tests across examples.
3. Separate recurring conventions from isolated exceptions; support each pattern with file evidence.
4. Return a concise convention guide and representative files for future work.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

An evidence-backed convention guide with representative files, observed exceptions, and reusable implementation patterns.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Enumerate representative files when paths are absent, read examples, and compare recurring conventions. Return evidence and exceptions without changing implementation.
