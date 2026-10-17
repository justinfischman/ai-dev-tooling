---
name: deep-context
description: Map a codebase area, dependencies, patterns and change locations
  through specialist exploration. Use to gather implementation context; do not
  modify code.
keywords:
  - deep
  - context
input_schema:
  type: object
  properties:
    target:
      type: string
      description: Repository area, module, or file to understand
    goal:
      type: string
      description: Specific behavior, architecture, or edit-context question
  required:
    - target
skills:
  - list-structure
  - read-files
  - search-code
  - extract-patterns
  - trace-dependencies
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# deep-context

## Input

- `target`: Repository area, module, or file to understand.
- `goal`: Specific behavior, architecture, or edit-context question.

## Restrictions

Perform read-only source investigation through the acting agent under `skill-execution`. Apply reading, searching, tracing, and context procedures to the bounded evidence needs. Independent reads/searches may proceed concurrently; dependent reads wait for discovered paths. Return unmet evidence work with its scope and expected sources; the acting agent selects any permitted collaborator. Never edit project files or require state-changing operations.

## Procedure

1. Bound the repository area and locate its entrypoints and owners.
2. Gather structure, implementation, imports, consumers, patterns, tests, and documentation through read-only tools or authorized specialists.
3. Trace consequential relationships and verify likely edit locations against source.
4. Return a contextual map with evidence, uncertainty, and recommended investigation boundaries.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A grouped context report covering responsibilities, entrypoints, dependencies, patterns, likely edit locations, and evidence gaps.

Use the [report template](templates/role-output.md) for the full field structure.


## Work requirements

Enumerate the bounded area, read metadata and representative source, search imports/callers, and compare patterns. Dependency reads wait for discovered paths; return a verified map without modifying source.
