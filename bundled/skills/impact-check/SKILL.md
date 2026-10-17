---
name: impact-check
description: Check patterns, dependencies, consumers, tests and breaking-change
  risk before modifying code; return impact and readiness findings.
keywords:
  - impact
  - check
input_schema:
  type: object
  properties:
    change:
      type: string
      description: Proposed operation and its target contract
    paths:
      type: array
      items:
        type: string
      description: Target paths
  required:
    - change
skills:
  - map-impact
  - read-files
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# impact-check

## Input

- `change`: Proposed operation and its target contract.
- `paths`: Target paths.

## Restrictions

Perform read-only source investigation through the acting agent under `skill-execution`. Apply reading, searching, tracing, and context procedures to the bounded evidence needs. Independent reads/searches may proceed concurrently; dependent reads wait for discovered paths. Return unmet evidence work with its scope and expected sources; the acting agent selects any permitted collaborator. Never edit project files or require state-changing operations.

## Procedure

1. Read the proposed operation and its target contracts.
2. Check existing patterns, callers, interfaces, dependencies, tests, and documentation before selecting edit boundaries.
3. Determine which consumers need coordinated changes and which validation gates are required.
4. Return readiness, impacted files, blockers, and bounded implementation guidance.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A ready/blocked assessment with affected paths, contract risks, required follow-ups, and justified validation gates.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Read target contracts and examples, search direct/transitive consumers and tests/docs/configuration, and assess compatibility. Require a complete evidence-backed readiness assessment before mutation.
