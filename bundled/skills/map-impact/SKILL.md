---
name: map-impact
description: Map the blast radius and ordered follow-up changes for proposed
  code modifications using dependency and symbol searches.
keywords:
  - map
  - impact
input_schema:
  type: object
  properties:
    change:
      type: string
      description: Proposed contract or behavior change
    paths:
      type: array
      items:
        type: string
      description: Affected source paths
  required:
    - change
skills:
  - trace-dependencies
  - search-code
  - read-files
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# map-impact

## Input

- `change`: Proposed contract or behavior change.
- `paths`: Affected source paths.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Identify the proposed change, touched symbols, and contracts before tracing consumers.
2. Use dependency and symbol evidence to map direct and transitive consumers, tests, documentation, configuration, and exports.
3. Identify breaking contracts and order all required follow-up changes by their dependencies.
4. Return an evidence-backed impact map and unresolved compatibility risks.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

An impact map of changed contracts and consumers with ordered code, test, documentation, export, and configuration follow-ups.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Read changed contracts, trace imports/consumers, and search symbol/string references across source, tests, configuration, exports, and documentation. Return dependency-ordered follow-up work with coverage limits.
