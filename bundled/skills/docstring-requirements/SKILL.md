---
name: docstring-requirements
description: Apply docstring requirements to a scoped project task and verify the result.
keywords:
  - python
  - docstrings
  - public-api
input_schema:
  type: object
  properties:
    target_paths:
      type: string
      description: Python API files or symbols.
    mode:
      type: string
      description: Assess or edit documentation.
  required:
    - target_paths
rules:
  - skill-execution
  - rule-docstring-requirements
metadata:
  opencode/autoinvoke: false
---

# Apply docstring requirements

## Input

Provide target public Python APIs and requested documentation mode.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Inspect public signatures, behavior, exceptions, and current docstrings.
3. Compare each API against the documented style and record omissions or inaccurate claims.
4. For an authorized edit, update docstrings from observed behavior and verify documentation and lint checks.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read public signatures, observed behavior, exceptions, and existing documentation. Assess omissions or edit assigned docstrings, then run relevant documentation/lint checks; do not infer behavior from desired wording.
