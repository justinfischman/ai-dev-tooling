---
name: factory-pattern-libraries
description: Apply factory pattern libraries to a scoped project task and verify the result.
keywords:
  - factory
  - infrastructure
  - dependency-injection
input_schema:
  type: object
  properties:
    construction_sites:
      type: string
      description: Target infrastructure object construction.
    interface_requirements:
      type: string
      description: Required shared interfaces and replacements.
  required:
    - construction_sites
rules:
  - skill-execution
  - rule-factory-pattern-libraries
metadata:
  opencode/autoinvoke: false
---

# Apply factory pattern libraries

## Input

Provide construction sites, service interfaces, and replacement or testing requirements.

## Procedure

1. Read [the applicable standards](references/standards.md) and identify criteria relevant to the input.
2. Inspect how infrastructure objects are constructed and which consumers depend on them.
3. Design a factory returning the shared interface and inject dependencies at the composition root.
4. Apply the design only to the requested scope and verify alternative implementations and tests.
5. Report the applied changes or source-backed violations, verification results, and any remaining scope.

## Output

A scoped assessment or authorized change, with criteria applied, evidence, and verification results.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read construction sites and consumers, identify shared interfaces/composition roots, and assess or implement assigned factory/injection changes. Verify alternate implementations and tests without assuming external services are available.
