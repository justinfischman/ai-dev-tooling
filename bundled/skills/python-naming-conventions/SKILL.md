---
name: python-naming-conventions
description: Apply python naming conventions to a scoped project task and verify the result.
keywords:
  - python
  - naming
  - pep8
input_schema:
  type: object
  properties:
    target_paths:
      type: string
      description: Python files or symbols.
    mode:
      type: string
      description: Assess or rename.
    public_contracts:
      type: string
      description: Names that must remain stable.
  required:
    - target_paths
rules:
  - skill-execution
  - rule-python-naming-conventions
metadata:
  opencode/autoinvoke: false
---

# Apply python naming conventions

## Input

Provide Python files or symbols and any required rename scope.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Identify symbols and their semantic roles, plus public or serialization names that must remain stable.
3. Compare names with the applicable convention and trace consumers of proposed renames.
4. Apply authorized renames across consumers and check imports, tests, and externally visible contracts.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read Python symbol roles and public/serialization contracts; search consumers; assess names or apply assigned coordinated renames. Verify imports, checks, and behavior while preserving stable public contracts.
