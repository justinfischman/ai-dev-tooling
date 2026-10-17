---
name: project-advisor-generator
description: Analyze a project and generate a project-specific advisor plus
  development rules grounded in its actual architecture and conventions.
keywords:
  - project
  - advisor
  - generator
input_schema:
  type: object
  properties:
    project_root:
      type: string
      description: Project to analyze
    output_directory:
      type: string
      description: Authorized collection directory for generated actor and capsules
  required:
    - project_root
skills:
  - software-engineering-patterns
  - deep-context
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# project-advisor-generator

## Input

- `project_root`: Project to analyze.
- `output_directory`: Authorized collection directory for generated actor and capsules.

## Restrictions

Follow `skill-execution` and the acting agent’s assigned scope. This procedure grants no additional authority.

## Procedure

1. Survey actual project structure, stack, architecture, dependency boundaries, and conventions.
2. Extract evidence-backed advisor responsibilities and reusable project constraints.
3. Generate the advisor and rule definitions using the owned templates and canonical frontmatter.
4. Validate referenced skills, rules, tools, and outputs; return created definitions and supporting project evidence.

Load the [execution reference](references/execution.md) before the relevant operation; it contains the exact original domain criteria, phase ordering, and output requirements. Do not substitute these steps for those specifics.

## Escape hatches

Skip an optional investigation only when its supplied evidence is sufficient and state the reason. Never skip required verification, permission boundaries, or an explicit blocking gate.

## Expected output

A concise project actor plus declared procedural skill and rule capsules, owned reference inventories, and dependency-validation results.

The [execution reference](references/execution.md) defines detailed report fields and phase-specific contracts.


## Work requirements

Enumerate/read project structure, stack, interfaces, wiring, and patterns; trace dependencies and existing utilities; create assigned actor/skill/rule capsules with explicit frontmatter. Verify inventories, schema, links, closure, and evidence; installation/client configuration is separate work.
