---
name: write-code
description: Implement an exact code specification using project patterns,
  strict types, boundary validation and appropriate error handling.
keywords:
  - write
  - code
input_schema:
  type: object
  properties:
    spec:
      type: string
      description: Exact implementation signatures, behavior, and contracts
    files:
      type: array
      items:
        type: string
      description: Assigned absolute implementation paths
    language:
      type: string
      description: Implementation language
  required:
    - spec
skills:
  - python-naming-conventions
  - typescript-naming-conventions
  - docstring-requirements
  - factory-pattern-libraries
  - error-boundary-components
  - software-engineering-patterns
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# write-code

## Input

- `spec`: Exact implementation signatures, behavior, and contracts.
- `files`: Assigned absolute implementation paths.
- `language`: Implementation language.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Read the implementation specification and local pattern files; resolve existing contracts before editing.
2. Implement only the requested behavior with complete types, boundary validation, and appropriate error handling.
3. Update affected imports and callers while respecting owned file boundaries and other contributors.
4. Verify the changed implementation and return files, behavior, validation, and unresolved blockers.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Completed implementation files with a precise behavior summary, updated consumers, performed checks, and unresolved blockers.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read the precise spec, pattern evidence, contracts, and consumers; create/edit assigned implementation and coordinated callers; execute strict types, boundary/error behavior, and relevant checks. Return out-of-scope migration or missing inputs as work requirements.
