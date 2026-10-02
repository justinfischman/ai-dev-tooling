---
name: improve-agents
description: "Audit, improve, or create autonomous AI agents — identifies gaps, staleness, and improvement opportunities across any tool environment."
keywords: ["agents","audit","profiles"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Improve Agents

Audit existing agents and improve them or create new ones according to standard agent engineering guidelines.

## Step 1: Get the Goal

If not specified, ask:
- **Target**: Improve a specific agent? Audit all agents? Create a new agent?
- **Focus**: What aspect to improve (description, instructions, patterns, tools)?

## Step 2: Read Standards and Inventory

Read these in parallel:
- `agents/AGENTS.md` (or tool agent authoring guide)
- All agent files in `agents/` (or `~/.claude/agents/`, `~/.cursor/agents/`, `.cursor/agents/`, `.claude/agents/`)

## Step 3: Evaluate Each Agent

Check the selected role definitions against their actual responsibilities. Read [audit-criteria.md](references/audit-criteria.md).

## Step 4: Generate Improvement Plan

Summarize the inspected roles and proposed changes. Read [agent-audit-report.md](templates/agent-audit-report.md).

## Step 5: Execute Improvements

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
