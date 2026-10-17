---
name: refactor
description: Apply a behavior-preserving restructuring with complete consumer migration.
keywords:
  - refactor
  - migration
  - impact
dependencies: &a1
  - safe-add-import
  - safe-change-function-signature
  - safe-copy-paste-code
  - safe-delete-code
  - safe-extract-function
  - safe-modify-api-endpoint
  - safe-modify-dict-key
  - safe-move-file
  - safe-rename-symbol
  - safe-update-dependency
  - impact-check
  - validate
  - update-docs
input_schema:
  type: object
  properties:
    operation:
      type: string
      description: Requested restructuring.
    targets:
      type: string
      description: Files, symbols, or interfaces to change.
    preserved_behavior:
      type: string
      description: Behavior and compatibility to retain.
  required:
    - operation
skills: *a1
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Refactor a repository safely

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Identify the requested operation and preserved behavior using [operation types](references/operation-types.md). Establish the target symbols and acceptance criteria.
2. Apply `impact-check` to trace callers, imports, configuration, generated interfaces, and external consumers before editing. Identify breaking changes and an ordered migration path.
3. Apply the matching declared `safe-*` skill. Update definitions and all affected consumers together; do not duplicate obsolete code or weaken contracts to bypass failures.
4. Apply `validate` to run applicable type checks and behavior tests. Inspect the final diff for unintended behavior changes and lingering old references.
5. Apply `update-docs` to update affected documentation and fill [the refactor report](templates/refactor-report.md).

## Output

The restructuring, migrated consumers, verification evidence, and compatibility risks. Inspection may be narrow for a local change; consumer tracing and verification may not be skipped.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read/search definitions and all material consumers; apply the selected safe operation, migrate assigned callers/configuration/docs/tests, and run applicable validators. Preserve behavior and return unresolved consumer ownership as work requirements.
