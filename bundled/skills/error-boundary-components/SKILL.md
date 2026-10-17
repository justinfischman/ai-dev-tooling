---
name: error-boundary-components
description: Apply error boundary components to a scoped project task and verify the result.
keywords:
  - react
  - errors
  - fallbacks
input_schema:
  type: object
  properties:
    component_paths:
      type: string
      description: React components or critical subtrees.
    failure_scenarios:
      type: string
      description: Rendering or asynchronous failures to handle.
    mode:
      type: string
      description: Assess or implement boundaries.
  required:
    - component_paths
rules:
  - skill-execution
  - rule-error-boundary-components
metadata:
  opencode/autoinvoke: false
---

# Apply error boundary components

## Input

Provide React component paths and critical async or rendering failure scenarios.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Identify component ownership, async failures, loading states, and critical user flows.
3. Select boundary placement and recovery behavior from the existing architecture.
4. Implement or assess fallback and retry behavior, then test representative failures without swallowing errors.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read component ownership, failures, loading states, and flows; assess boundary placement or edit assigned fallback/retry behavior; verify representative failures with the existing test setup. Do not swallow errors to pass checks.
