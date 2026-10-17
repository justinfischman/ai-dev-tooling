# Agent definition template

Create `agents/{name}/AGENT.yaml` in the authorized collection. Agents are actors;
keep reusable procedures in skills and constraints in rules. Replace placeholders
with actual slugs and descriptions, declare the full dependency closure, and
validate the resulting YAML against the agent contract.

```yaml
schemaVersion: 1
kind: agent
name: "{name}"
description: "Role purpose and when to choose this actor."
version: 1.0.0
dependencies: [skill:mcp-tool-discovery, rule:agent-collaboration]
capabilities: [discover_tools, read_resource]
capabilityRequirements:
  required: [discover_tools, read_resource]
  conditional: []
inputs: [Precise task inputs]
outputs: [Concrete deliverables and actual verification evidence]
resourceRequirements: [Imported installed skills/rules and applicable references]
permissions:
  read: Installed dependency resources; add assigned source scope only when needed.
  write: None unless explicitly assigned and declared.
  execute: None unless a scoped execution capability is declared.
  delegate: Only authorized distinct actors through an advertised client interface.
instructions: |
  ## Motivation
  Describe the desired outcome and this actor's responsibility.

  ## Approach
  Apply the declared skills that fit the input. Resolve uncertainty with evidence,
  preserve scope, and coordinate with authorized distinct specialists when needed.

  ## Capabilities and boundaries
  State permitted operations, responsibility boundaries, and meaningful constraints.

  ## Expected output
  Return concrete deliverables, evidence, and remaining work.
```

Add real operation selectors needed by the imported procedures. Classify required
and conditional capabilities explicitly; each conditional group needs `capabilities`,
`when`, and `limits`. Every requirement must also appear in `capabilities`.
Qualified selectors such as `filesystem.read_text_file` infer MCP dependencies;
unqualified names describe client operations and must resolve to advertised APIs.
`discover_tools` and `read_resource` are operation labels, not callable API names.

Inputs, outputs, resources, permission scopes, and conditional limits are typed
fields. Never bury them in annotations. Permission strings are instructions, not
native grants. The same canonical agent must render for every target harness;
unsupported native behavior must be reported rather than silently changed.
