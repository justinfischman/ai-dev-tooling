---
name: testing-standards
description: Apply testing standards to a scoped project task and verify the result.
keywords:
  - tests
  - pytest
  - vitest
  - coverage
input_schema:
  type: object
  properties:
    behavior:
      type: string
      description: Observable behavior or change to test.
    test_scope:
      type: string
      description: Target test files or project.
    framework:
      type: string
      description: Existing framework and conventions.
  required:
    - behavior
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Apply testing standards

## Input

Provide behavior or changed files, known failure cases, and the project test framework.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Inspect existing test conventions and identify observable behavior, boundaries, and important failure cases.
3. Design independent assertions and fixtures that exercise behavior instead of mirroring the implementation.
4. Write or assess tests in the requested scope, run them, and inspect failures and untested risks.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read behavior/criteria and test conventions, design observable assertions and fixtures, assess or write assigned tests, and execute applicable checks. Report unrun coverage and missing infrastructure without inventing success.
