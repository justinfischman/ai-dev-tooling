---
name: review-architecture
description: Review component boundaries, dependency direction, and structural consistency.
keywords: [review, evidence]
input_schema:
  type: object
  properties:
    target:
      type: string
      description: Scoped plan, change, files, or behavior to review.
    criteria:
      type: string
      description: Requirements, constraints, workload, and supplied evidence.
  required: [target]
skills: [trace-dependencies, extract-patterns]
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# review-architecture

## Input

A scoped target and its applicable criteria, project context, and available evidence.

## Restrictions

Remain read-only. Specify the scoped evidence and any required validation work; the acting agent selects permitted operations under `skill-execution`. Applying a skill does not expand authority.

## Procedure

1. Establish required component placement, data flow, state management, API style, integration abstractions, and event model from project evidence and supplied contracts.
2. Trace affected imports, interfaces, consumers, and state transitions. Identify new cycles, forbidden layer access, misplaced components, and inconsistent integration or event handling.
3. Separate required contract violations from optional design improvements. Explain the concrete downstream failure or maintenance consequence and compare corrective alternatives.

## Expected output

A criterion-to-evidence review with prioritized findings, inspected paths or symbols, concrete corrective actions, actual checks, and uncertainty. Distinguish blocking required criteria from optional improvements; do not infer success from missing evidence.


## Work requirements

Read contracts and source; trace imports, interfaces, consumers, and data/state flow. Return required boundary violations separately from optional improvements; remain read-only.
