---
name: project-summary
description: Produce a useful summary of an unfamiliar local project.
keywords:
  - project
  - summary
  - architecture
input_schema:
  type: object
  properties:
    repository_path:
      type: string
      description: Project root.
    questions:
      type: string
      description: Questions the summary must answer.
  required:
    - repository_path
skills:
  - evidence-notes
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

1. Clarify the requested project path and questions.
2. Inspect entrypoints, package metadata, and representative implementation files using available read tools.
3. Follow [evidence-notes](../evidence-notes/SKILL.md) to record claims.
4. Fill the [summary template](templates/summary.md) using supported observations. Follow the [scope guidance](references/scope.md).
5. Report uncertainties and recommendations without executing changes.

## Output

## Input

- **repository_path**: Project root.
- **questions**: Questions the summary must answer.


Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read scoped entrypoints, package metadata, and representative implementation; verify observations and record evidence. Return the requested project summary without executing changes.
