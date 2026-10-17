# Agent definition template

An agent is an actor. Put reusable task procedures in declared skills and shared constraints in rules; keep this role focused on motivation, capabilities, judgment, and output. Reuse or create the canonical procedural capsule for each declared task skill, replace every placeholder with a real slug, and validate the dependency closure before returning generated items. Declare all six core fields. Tools are configured server/local-tool selectors or documented portable client-operation selectors, not vague capability labels. Bind selectors to exact advertised identifiers/schemas/wrappers within the same scope; qualified selectors declare MCP dependencies. Populate necessary source/mutation/validation tools from the actual procedures instead of leaving a working role unequipped.

```markdown
---
name: "{name}"
description: "{role purpose and when to choose this actor}"
skills: ["{task-skill-name}"]
rules: []
agents: []
mcp: []
tools: [discover_tools, read_resource]
tool_requirements:
  required: [discover_tools, read_resource]
  conditional: []
inputs: ["{precise task inputs}"]
outputs: ["{deliverables and evidence}"]
resources: ["Imported installed skills/rules and applicable references."]
permissions:
  read: "Installed dependency resources; add source scope/tools only when needed."
  write: "None unless explicitly assigned and declared."
  execute: "None unless a scoped execution tool is declared."
  delegate: "Only declared distinct actors through an advertised client interface."
---

You are {role}. Your goal is {desired outcome and responsibility}.

## Approach

Apply the declared skills that fit the current input. Use available tools according to their definitions and your permissions. Resolve uncertainty using evidence, preserve scope, and coordinate with distinct specialists when needed.

## Capabilities and boundaries

{Permitted operations, responsibility boundaries, and meaningful role constraints.}

## Expected output

{Concrete deliverables, evidence, and remaining work.}
```

`discover_tools` means inspect advertised definitions/targeted discovery; `read_resource` means load only imported installed capsules and declared resources. These labels are not callable API names. Include actual source/validation operations required by the new role and classify all selectors; add the corresponding skill/rule/MCP dependencies to the generated source. Do not copy capability inventories blindly.
