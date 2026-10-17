---
name: answer-question
description: Answer codebase location, behavior, dependency, pattern and
  architecture questions through scoped evidence gathering; continue until
  claims are supported.
keywords:
  - answer
  - question
input_schema:
  type: object
  properties:
    question:
      type: string
      description: The codebase question requiring source-backed answers
    repository_path:
      type: string
      description: Repository or directory to inspect
  required:
    - question
skills:
  - search-code
  - read-files
  - deep-context
  - extract-patterns
  - trace-dependencies
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# answer-question

## Input

- `question`: The codebase question requiring source-backed answers.
- `repository_path`: Repository or directory to inspect.

## Restrictions

Perform read-only source investigation through the acting agent under `skill-execution`. Apply reading, searching, tracing, and context procedures to the bounded evidence needs. Independent reads/searches may proceed concurrently; dependent reads wait for discovered paths. Return unmet evidence work with its scope and expected sources; the acting agent selects any permitted collaborator. Never edit project files or require state-changing operations.

## Procedure

1. Classify the question as location, behavior, dependencies, conventions, or architecture; name the claims requiring evidence.
2. Choose targeted search, file extraction, dependency tracing, or contextual exploration; identify independent evidence work and its scope; the acting agent decides permitted execution.
3. Check returned file and line evidence against every claim; expand only unresolved searches and disclose limits.
4. Synthesize a direct answer with precise source citations and the remaining uncertainty.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A direct answer with verified file:line citations for material claims, search scope, and explicit uncertainty.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Read and search scoped source, inspect exact definitions and consumers, and gather independent evidence. Return file/line support and unanswered claims; source investigation remains read-only.
