---
name: improve-agents
description: Audit, improve, or create autonomous AI agents — identifies gaps,
  staleness, and improvement opportunities across any tool environment.
keywords:
  - agents
  - audit
  - profiles
input_schema:
  type: object
  properties:
    target_paths:
      type: string
      description: Role definitions or new role location.
    goal:
      type: string
      description: Audit, improvement, or creation objective.
  required:
    - target_paths
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Improve Agents

## Input

- **target_paths**: Role definitions or new role location.
- **goal**: Audit, improvement, or creation objective.


Audit existing agents and improve them or create new ones according to standard agent engineering guidelines.

1. **Get the Goal**

If not specified, ask:
- **Target**: Improve a specific agent? Audit all agents? Create a new agent?
- **Focus**: What aspect to improve (description, instructions, patterns, tools)?

2. **Read Standards and Inventory**

Read these in parallel:
- `agents/AGENTS.md` (or tool agent authoring guide)
- All agent files in `agents/` (or `~/.claude/agents/`, `~/.cursor/agents/`, `.cursor/agents/`, `.claude/agents/`)

3. **Evaluate Each Agent**

Check the selected role definitions against their actual responsibilities. Read [audit-criteria.md](references/audit-criteria.md).

4. **Generate Improvement Plan**

Summarize the inspected roles and proposed changes. Read [agent-audit-report.md](templates/agent-audit-report.md).

5. **Execute Improvements**

For each issue or gap, either:

### Improving an existing agent

Read the current file, then edit:
- Fix stale tool references
- Strengthen the description with specific triggers
- Add missing domain rules or output format
- Move rules that belong on another agent
- Fix model assignment

### Creating a new agent

Adapt the persona, capabilities, and output contract to the target client. Read [agent-definition.md](templates/agent-definition.md).

## Standard Agent Frontmatter Reference

Consult supported fields; model tier labels are conceptual, not universal client IDs. Read [frontmatter-fields.md](references/frontmatter-fields.md).


## Prompt engineering and delegation

Apply these requirements when creating or updating agents, skills, and shared instructions:

- State the purpose, when to use the procedure, required inputs, constraints, execution steps, and expected output/evidence. Explain motivation only where it changes a decision.
- Make execution self-contained: define ambiguous terms, identify required resources and prerequisites, and specify how missing inputs are obtained. Do not assume access, tools, permissions, prior decisions, or conversation history.
- Before delegating, check what context the recipient actually receives. If that is uncertain and materially affects the task, ask what context it has; otherwise provide the small relevant context directly.
- A delegation prompt must include the bounded objective, relevant facts or exact source references, constraints and authority, acceptance criteria, and output format. Never rely on “as discussed” or an unshared parent conversation.
- Keep instructions direct and concise: remove repetition and generic advice; link optional detail for on-demand reading while keeping execution-critical requirements in the main procedure.
- Verify from a fresh recipient's perspective: can it start, choose the right action, handle missing prerequisites, and produce a verifiable result without guessing? Fix gaps before considering the update complete.

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read authoring standards, selected definitions, imported procedures, and tool requirements; compare actual responsibilities with dependencies and boundaries. Create/edit only assigned definitions and resources; validate canonical format, links, closure, and client limitations.
