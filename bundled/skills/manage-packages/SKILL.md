---
name: manage-packages
description: Add, remove, update or audit npm/yarn/pnpm/pip/poetry/uv
  dependencies; check compatibility and consumers before changing manifests.
keywords:
  - manage
  - packages
input_schema:
  type: object
  properties:
    operation:
      type: string
      description: add, remove, update, or audit
    packages:
      type: array
      items:
        type: string
      description: Package names or scoped targets
    project_root:
      type: string
      description: Project root
  required:
    - operation
skills:
  - dependency-management
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# manage-packages

## Input

- `operation`: add, remove, update, or audit.
- `packages`: Package names or scoped targets.
- `project_root`: Project root.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Inspect the requested package action, manifest, lockfile, runtime constraints, and consumers.
2. Check compatibility, available project package-manager commands, and required version constraints.
3. Apply the authorized manifest and lockfile change without introducing duplicate managers or unrelated upgrades.
4. Verify installation and affected consumers; return dependency changes, checks, and compatibility risks.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

Manifest and lockfile changes, selected compatible versions, installation/consumer verification, and remaining package risks.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read/search manifests, lockfiles, constraints, and consumers; obtain compatibility/release evidence; apply the assigned package-manager operation and run affected checks. Audit alone is nonmutating; require explicit changed-package and migration scope.
