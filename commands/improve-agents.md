---
name: Improve Agents
description: Audit, improve, or create Claude Code agents in ~/.claude/agents/ and .claude/agents/ — identifies gaps, staleness, and improvement opportunities
---

# Improve Agents

Audit existing agents and improve them or create new ones.

## Step 1: Get the Goal

If not specified, ask:
- **Target**: Improve a specific agent? Audit all agents? Create a new agent?
- **Focus**: What aspect to improve (description, instructions, patterns, tools)?

## Step 2: Read Standards and Inventory

Read these in parallel:
- `~/.claude/agents/AGENTS.md` — the authoritative agent authoring guide (evaluation criteria live here)
- All agent files in `~/.claude/agents/` and `.claude/agents/` (if it exists)

## Step 3: Evaluate Each Agent

Evaluate each agent against the criteria in `~/.claude/agents/AGENTS.md`. Key checks:

- **Description**: Is it a complete sentence with specific triggers ("Use when...", "Use before...")? Not vague?
- **Domain rules**: Does the agent own the rules for its domain? Are rules missing or duplicated from elsewhere?
- **Tool declaration**: Are tools restricted to what the agent actually needs?
- **Scope**: Does the agent do one thing? If it touches 3+ domains, should it be split?
- **Output format**: Is the return format documented so callers know what to expect?
- **Stale references**: No Cursor-specific fields (`subagent_type`), no references to removed tools?
- **Model assignment**: Haiku for simple formatting/auditing, Sonnet (default) for analysis, Opus only for maximum capability tasks?

## Step 4: Generate Improvement Plan

```
AGENT AUDIT REPORT

Agents Reviewed: {count}
├─ Global (~/.claude/agents/): {count}
└─ Project (.claude/agents/): {count}

Issues Found:
├─ Stale references: {list}
├─ Weak descriptions: {list}
├─ Missing domain rules: {list}
├─ Duplicated rules (belong on another agent): {list}
├─ Missing output format: {list}
└─ Wrong model: {list}

Gaps Identified:
1. {gap} — suggested: {agent_name}
2. ...

Recommended Actions:
1. {action} for {agent}
2. ...
```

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

Create `.claude/agents/{name}.md` (or `~/.claude/agents/{name}.md` for global) following the structure in `~/.claude/agents/AGENTS.md`:

```markdown
---
name: {name}
description: >
  {When and why to use this agent — be specific about triggers.
  Use when X, before Y, after Z.}
model: {haiku | sonnet | opus — omit to inherit}
tools:
  - {tool1}
  - {tool2}
---

You are {role}. Your job: {single sentence purpose}.

## When Invoked

{What context do you expect? What should you do first?}

## Process

### Step 1: {First action}
...

## Output Format

{Example of what you return}

## Domain Rules

- {constraint or quality gate 1}
- {constraint or quality gate 2}
```

## Claude Code Agent Frontmatter Reference

| Field | Purpose | Values |
|-------|---------|--------|
| `name` | Agent identifier | kebab-case string |
| `description` | Auto-invocation trigger (shown in /agents) | Specific sentence with "Use when..." |
| `model` | Model override | `haiku`, `sonnet`, `opus` — omit to inherit |
| `tools` | Restrict available tools | List of tool names — omit to allow all |

**Note:** `subagent_type` is a Cursor-specific field — do NOT use it in Claude Code agents.
