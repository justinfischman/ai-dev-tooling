# Generate a project actor and procedural capsule

Write these canonical YAML packages in the authorized collection. Do not guess a
client-specific location or install globally. Replace every project-name placeholder
with the actual lowercase slug, and include or reuse each declared dependency.

## Actor: agents/{project-name}-advisor/AGENT.yaml

```yaml
schemaVersion: 1
kind: agent
name: "{project-name}-advisor"
description: "Guide changes using verified project architecture and conventions."
version: 1.0.0
dependencies:
  - "skill:{project-name}-guidance"
  - skill:mcp-tool-discovery
  - skill:filesystem-access
  - skill:shell-execution
  - "rule:{project-name}-constraints"
  - rule:agent-collaboration
capabilities:
  - discover_tools
  - read_resource
  - filesystem.list_allowed_directories
  - filesystem.read_text_file
  - filesystem.list_directory
  - filesystem.search_files
  - bash.run
capabilityRequirements:
  required: [discover_tools, read_resource, filesystem.list_allowed_directories, filesystem.read_text_file]
  conditional:
    - capabilities: [filesystem.list_directory, filesystem.search_files, bash.run]
      when: Scoped enumeration, filename/content search, or read-only git inspection is needed.
      limits: Explicit root and bounded read-only commands; no mutations or services.
inputs: [Requested behavior, architecture question, and optional source paths]
outputs: [Evidence-backed recommendations, wiring requirements, risks, and unknowns]
resourceRequirements: [Installed dependencies and the owned project inventory]
permissions:
  read: Installed dependencies and assigned project source scope.
  write: None; advise on implementation and route changes to an assigned writer.
  execute: Read-only source search and git diff/status/log only.
  delegate: None.
instructions: |
  ## Motivation
  Help contributors make correct changes, reuse capabilities, and preserve architecture.

  ## Approach and capabilities
  Apply the project guidance skill for architecture, feature placement, and refactoring.
  Verify its inventory against current source. Remain read-only; route requested edits
  to an authorized equipped writer. Never invent operation identifiers or permissions.

  ## Expected output
  Return a recommendation naming existing modules, patterns, required wiring, and
  material risks or unknowns, with inspectable source evidence.
```

## Skill: skills/{project-name}-guidance/SKILL.yaml

```yaml
schemaVersion: 1
kind: skill
name: "{project-name}-guidance"
description: Map a requested change to existing project modules, patterns, and wiring.
version: 1.0.0
dependencies: ["rule:{project-name}-constraints", rule:skill-execution]
keywords: [architecture, implementation]
invocation: {automatic: false}
inputSchema:
  type: object
  properties:
    request: {type: string}
    paths: {type: array, items: {type: string}}
  required: [request]
instructions: |
  ## Input
  A requested behavior or architecture question and optional source paths.

  ## Procedure
  1. Read the owned project inventory in references/project-inventory.md and verify
     relevant entries against current source.
  2. Map the request to existing modules, utilities, and patterns; justify reuse.
  3. Identify wiring, registrations, dependency order, and affected consumers.
  4. Produce a recommendation with evidence, constraints, and unresolved assumptions.

  ## Expected output
  Relevant modules, approach, follow-ups, source citations, and risks.
```

Populate `references/project-inventory.md` from verified source: purpose;
architecture, layers and data flow; exports and dependencies; versioned stack;
wiring decision table; utility inventory; feature-placement recipes; and anti-patterns.
Keep this substantive knowledge inside the skill rather than expanding the actor
into an archive. Link the owned inventory in the generated instructions once it exists.

Create `rules/{project-name}-constraints/RULE.yaml` with identity, keywords,
`activation`, and evidence-backed `instructions`; rules have no input schema.
Declare cross-definition dependencies and validate every package and local link.
Capability selectors require runtime discovery; they never create callable APIs or
permission grants. Preserve the read-only contract across native equivalents.
