---
name: typescript-naming-conventions
description: Apply typescript naming conventions to a scoped project task and verify the result.
keywords:
  - typescript
  - naming
  - react
input_schema:
  type: object
  properties:
    target_paths:
      type: string
      description: TypeScript files or symbols.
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
  - rule-typescript-naming-conventions
metadata:
  opencode/autoinvoke: false
---

# Apply typescript naming conventions

## Input

Provide TypeScript files or symbols and any required rename scope.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Identify symbol roles and distinguish internal names from public API and serialized keys.
3. Compare names with the applicable convention and trace imports, exports, and consumers.
4. Apply authorized renames consistently and run strict compilation and relevant consumer tests.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read symbol roles and public/API/serialization contracts; search imports/exports/consumers; assess names or apply assigned renames. Verify strict compilation and affected consumer tests.
