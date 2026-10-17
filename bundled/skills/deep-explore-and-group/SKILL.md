---
name: deep-explore-and-group
description: Map an unfamiliar repository area into responsibilities, relationships, and gaps.
keywords:
  - exploration
  - architecture
  - dependencies
dependencies: &a1
  - deep-context
  - list-structure
  - read-files
  - evidence-notes
input_schema:
  type: object
  properties:
    target:
      type: string
      description: Directory, module, or concept to explore.
    goal:
      type: string
      description: Investigation questions.
    depth:
      type: string
      description: Requested bounded investigation depth.
  required:
    - target
skills: *a1
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Explore and group repository evidence

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Identify the target directory or concept, investigation questions, and required depth.
2. Inspect directory structure, entrypoints, package metadata, public interfaces, and representative source files. Record source locations rather than guessing from names.
3. Trace imports and callers to identify dependencies, consumers, and analogous implementations. Read additional files only to answer unresolved questions.
4. Group findings with [analysis groups](references/analysis-groups.md), separating verified behavior, patterns, risks, and missing evidence.
5. Fill [the exploration report](templates/exploration-report.md) and identify focused follow-up investigations.

## Output

A grouped source-backed map with coverage boundaries and recommendations. Do not modify the explored project.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Enumerate and read the requested area, search relationships, and group source-backed findings. Require bounded depth and evidence for responsibility, dependency, pattern, and risk claims; no project mutation.
