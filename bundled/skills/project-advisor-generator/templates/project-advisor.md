# Generate a project actor and procedural capsule

Write these canonical definitions in the authorized collection output directory. Do not guess a client-specific config location or install globally.

## Actor: agents/{project-name}-advisor.md

```markdown
---
name: "{project-name}-advisor"
description: "Guide changes in {project-name} using verified architecture and conventions."
skills: ["{project-name}-guidance", mcp-tool-discovery, filesystem-access, shell-execution]
rules: ["{project-name}-constraints", agent-collaboration]
tools: [discover_tools, read_resource, filesystem.list_allowed_directories, filesystem.read_text_file, filesystem.list_directory, filesystem.search_files, bash.run]
agents: []
tool_requirements:
  required: [discover_tools, read_resource, filesystem.list_allowed_directories, filesystem.read_text_file]
  conditional:
    - tools: [filesystem.list_directory, filesystem.search_files, bash.run]
      when: "Scoped enumeration, filename/content search, or read-only git inspection is needed."
      limits: "Explicit root and bounded read-only commands; no mutations or services."
permissions:
  read: "Installed dependencies and assigned project source scope."
  write: "None; advise on implementation and route changes to an assigned writer."
  execute: "Read-only source search and git diff/status/log only."
  delegate: "None."
---

## Motivation

Help contributors make correct changes, reuse existing capabilities, and preserve this project’s architecture.

## Approach and capabilities

Apply the project guidance skill for architecture questions, feature placement, and refactoring decisions. Read and search source through advertised tools to verify that its inventory is current. Provide implementation guidance within the requested scope; this advisory actor remains read-only; route requested edits to a separately equipped writer. Never invent tool identifiers or assume project policy grants permission.

## Expected output

Return an evidence-backed recommendation naming existing modules and patterns, the proposed approach, required wiring, and material risks or unknowns.
```

## Skill: skills/{project-name}-guidance/SKILL.md

```markdown
---
name: "{project-name}-guidance"
description: "Map a requested project change to existing modules, patterns, and required wiring."
keywords: ["{project-name}", architecture, implementation]
input_schema:
  type: object
  properties:
    request:
      type: string
    paths:
      type: array
      items:
        type: string
  required: [request]
rules: ["{project-name}-constraints", skill-execution]
---

## Input

A requested behavior or architecture question and optional source paths.

## Procedure

1. Read the [owned project inventory](references/project-inventory.md) and verify relevant entries against current source.
2. Map the request to existing modules, utilities, and patterns; prefer justified reuse.
3. Identify required wiring, registrations, dependency order, and affected consumers.
4. Produce a concrete recommendation with evidence, constraints, and unresolved assumptions.

## Expected output

Relevant modules, implementation approach, required follow-ups, source citations, and risks.
```

Populate the generated capsule’s `references/project-inventory.md` from verified source: project purpose; architecture/layers/data flow; module map with exports/dependencies; versioned stack; wiring decision table; utility inventory; concrete feature-placement recipes; and anti-patterns. Preserve these substantive inventories as skill-owned resources instead of expanding the actor into a knowledge archive.

Create `rules/{project-name}-constraints/SKILL.md` with matching name, description, keywords, and concrete evidence-backed project constraints. Do not add input_schema to rules. Declare every cross-item dependency and verify local links before reporting generated artifacts.

The six actor fields are mandatory authoring declarations, including `agents: []`. `discover_tools` and `read_resource` are portable client selectors for advertised discovery and installed-capsule loading, not API names. Keep binding descriptions in the generated actor or its declared collaboration rule; the generated guidance skill describes operations and evidence. Include every declared dependency in the generated source without duplicating canonical definitions. Preserve read-only scope across native equivalents and wrappers.
