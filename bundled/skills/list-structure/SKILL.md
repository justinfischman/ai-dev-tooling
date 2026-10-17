---
name: list-structure
description: Maps the directory structure of a given path — files,
  subdirectories, counts by extension, and sizes.
keywords:
  - list
  - structure
input_schema:
  type: object
  properties:
    root:
      type: string
      description: Directory to inventory
    scope:
      type: string
      description: Requested depth, exclusions, and focus
  required:
    - root
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# list-structure

## Input

- `root`: Directory to inventory.
- `scope`: Requested depth, exclusions, and focus.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Resolve the requested root and scope exclusions before enumerating files.
2. Enumerate directories and files through permitted filesystem capabilities, excluding dependencies and generated trees when requested.
3. Group extensions, sizes, and notable entrypoints; mark unreadable or excluded areas.
4. Return the bounded tree and inventory, without changing the repository.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A bounded directory tree with file counts, extension/size summaries, notable entrypoints, and excluded or inaccessible areas.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Enumerate files/directories within the requested depth, exclusions, and allowed root; obtain counts and sizes where requested. Report observed inventory and inaccessible areas without mutation.
