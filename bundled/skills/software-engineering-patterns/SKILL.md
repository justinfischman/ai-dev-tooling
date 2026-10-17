---
name: software-engineering-patterns
description: Apply software engineering patterns to a scoped project task and verify the result.
keywords:
  - architecture
  - patterns
  - solid
input_schema:
  type: object
  properties:
    design_problem:
      type: string
      description: Responsibility or coupling issue.
    current_architecture:
      type: string
      description: Relevant components and interfaces.
    constraints:
      type: string
      description: Design constraints.
  required:
    - design_problem
rules:
  - skill-execution
  - rule-solid-principles
metadata:
  opencode/autoinvoke: false
---

# Apply software engineering patterns

## Input

Provide a design problem, current architecture, and constraints.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Identify responsibilities, data flow, ownership, and current sources of coupling.
3. Compare appropriate patterns with the simpler existing design; select the smallest approach that meets requirements.
4. Implement or recommend the chosen structure with interfaces, lifecycle, and failure behavior, then validate its consumers.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Inspect responsibilities, interfaces, ownership, lifecycle, and coupling; compare the smallest applicable design. Recommend or implement only assigned changes and verify consumers/failure behavior; assessment grants no mutation authority.
