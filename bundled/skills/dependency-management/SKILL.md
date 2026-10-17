---
name: dependency-management
description: Apply dependency management to a scoped project task and verify the result.
keywords:
  - dependencies
  - lockfiles
  - python
  - node
input_schema:
  type: object
  properties:
    package_request:
      type: string
      description: Package change or dependency assessment.
    manifest_path:
      type: string
      description: Project package manifest.
    constraints:
      type: string
      description: Compatibility and dependency scope requirements.
  required:
    - package_request
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Apply dependency management

## Input

Provide a package change request, manifest paths, and compatibility constraints.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Inspect manifests, lockfiles, runtime imports, and package-manager conventions.
3. Choose the dependency scope and version using compatibility, maintenance, and license evidence.
4. Update the manifest and lockfile using the project package manager, then check install and affected behavior.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Inspect manifests/locks/imports and package conventions; obtain compatibility/license/maintenance evidence. Assess or apply only the assigned package change and verify installation/consumers; assessment alone does not authorize updates.
