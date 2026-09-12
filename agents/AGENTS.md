# Agent Authoring Guide

Agents are self-contained specialists. Each one owns its domain rules, declares its tools, and does one job. Commands sequence agents; agents do not sequence commands.

---

## Required Structure

Every agent file must have:

1. **Frontmatter** — `name` and `description` are required. Add `model` only if this agent needs a specific model. Add `tools` only to restrict the default set.
2. **Purpose statement** — one sentence: what this agent does and when to invoke it.
3. **Domain rules** — the constraints, heuristics, and quality gates that govern this agent's work. These live here and nowhere else.
4. **Output format** — what the agent returns, so callers know what to expect.

---

## Rules

**Own your domain rules.**
If an agent writes code, it carries the type rules, naming rules, and quality gates. If it validates, it carries the pass/fail criteria. Rules that belong on the agent must not live on the calling command.

**No cross-agent duplication.**
Each rule has exactly one home. If a rule already lives on `write-code`, do not restate it on `analyze-and-plan`. Duplication drifts.

**Declare your tools.**
Agents should only use the tools they need. Restricting tools (`read` only, `bash` only) makes behavior predictable and prevents unintended side effects. A planning agent should not write files.

**Trust your callers.**
Agents do not need to know which command called them. They receive a task and context — that is enough. Do not encode caller-specific logic inside an agent.

**Stay focused.**
One concern per agent. If an agent's description touches 3+ distinct domains, split it. Size limit: if the agent file exceeds ~150 lines, it is doing too much.

**Never summarize what you intended — only what you did.**
An agent's output is a fact report, not a plan. If a write failed silently, the output must reflect that, not report success.

---

## Claude Code Tool Names (Exact Capitalization Required)

Tool names in `tools:` frontmatter must match exactly — all capitalized as shown below.

**Tool names must be capitalized exactly as shown.** With correct permissions configured in settings, custom agents DO execute real tools. If an agent shows `tool_uses: 0` and ~17k input tokens, it is a permissions issue — check settings rather than assuming a platform limitation.

| Tool | Purpose |
|---|---|
| `Agent` | Spawn sub-agents |
| `Skill` | Invoke a registered skill or command (use in `general-purpose` and orchestrators; avoid in specialized workers) |
| `Bash` | Execute shell commands |
| `Edit` | Edit existing files (diff-based) |
| `Glob` | File pattern matching |
| `Grep` | Search file contents |
| `Read` | Read file contents |
| `WebFetch` | Fetch content from a URL |
| `WebSearch` | Search the web |
| `Write` | Write/overwrite files |
| `TaskCreate` | Create tasks in the task list |
| `TaskGet` | Get a task by ID |
| `TaskList` | List all tasks |
| `TaskUpdate` | Update a task (status, owner, etc.) |
| `SendMessage` | Send messages to other agents |

For text-analysis agents that don't execute tools, omit the `tools:` field entirely or leave it empty — restricting to nonexistent tool names does not help.

---

## Anti-Patterns

| Anti-pattern | Why it's wrong | Correct approach |
|---|---|---|
| Re-embedding rules from CLAUDE.md | Creates drift when global rules update | Trust global rules; reference them by name |
| Doing I/O that belongs on a sub-agent | `analyze-and-plan` grepping inline | Delegate to `Explore` or `general-purpose` |
| Reporting intended actions as completed | Caller proceeds on false success | Report only confirmed outcomes |
| Carrying rules that belong on another agent | `analyze-and-plan` carrying `write-code` quality rules | Move rules to the agent that acts on them |
| Generic catch-all purpose | Hard to route correctly | Narrow the purpose; split if needed |
