# Repository Authoring Guide

`skills/<name>/` capsules are canonical. Edit their entrypoints and bundled resources directly. `npm run build` refreshes only the catalogs; `npm run check` and `npm test` validate changes. Keep skill-owned resources inside each capsule. Declare canonical skill dependencies in frontmatter and the manifest; never bundle duplicate agent/workflow definitions in references/agents or references/commands. Dependency installation remains an explicit Skills CLI selection. The root MCP CLI reads `mcp-servers/mcp-catalog.json`; bundled MCP installers must remain self-contained.

## Workflow Skill Authoring Guide

Workflow skills are sequencing procedures. They dispatch agents, wait for results, and report. They do not contain domain knowledge, quality rules, or direct file I/O.

Workflow definitions inside the skill capsules have two valid types:

- **Procedure commands** — numbered steps that sequence agent calls (e.g., `orchestrate-change`, `refactor`, `code-review`)
- **Reference commands** — knowledge documents invoked by name to return standards or conventions (e.g., `testing-standards`, `python-naming-conventions`)

Both are valid. The rules below apply to procedure commands. Reference commands have no structure requirements — they are knowledge, not logic.

---

## Required Structure (Procedure Commands)

1. **Frontmatter** — `name` and `description` are required.
2. **Hard rule block** — if this command must never do something (e.g., never write files directly), state it at the top, unambiguously.
3. **Numbered steps** — one agent dispatch per step. Each step names the agent, what it receives, and what it returns.
4. **Escape hatches** — explicitly state what may be skipped and what may never be skipped.
5. **Parallel dispatch rule** — when multiple agents can run in the same step, say so explicitly.

---

## Rules

**Commands sequence; agents execute.**
A procedure command's only job is ordering: dispatch this agent, wait, dispatch those agents in parallel, wait, report. Quality rules, coding standards, and domain knowledge belong on agents — not here.

**Never use file tools directly.**
All reads, writes, and shell commands go through agents. "Skip planning" means skip the planning *agent* — it never means write the file yourself.

**Escape hatches must be explicit and bounded.**
State exactly what may be skipped, under what conditions, and what may never be skipped. A vague escape hatch becomes permission to bypass everything.

**Reference commands are not procedures.**
A file like `testing-standards.md` that returns reference content when invoked is correct as-is. Do not force it into a numbered procedure. Just ensure it is accurate and does not duplicate agent-owned rules.

**No duplication across commands.**
If two commands share a step (e.g., both run `validate` at the end), that step belongs on the agent, not copy-pasted into both commands.

---

## Anti-Patterns

| Anti-pattern | Why it's wrong | Correct approach |
|---|---|---|
| Quality checklist embedded in a procedure step | Duplicates agent-owned rules; drifts | Reference the agent by name; let it carry the rules |
| Writing files directly as an "escape hatch" | Bypasses agent boundary; hard to audit | Always dispatch `write-code` or `execute-plan` |
| Vague escape hatch ("skip if context exists") | Interpreted as permission to skip everything | Name exactly what is skipped and what is not |
| Describing what each agent does in detail | Creates drift when agent changes | Name the agent; trust it to know its job |
| Mixing reference content with procedure steps | Two types of files, one set of rules | Keep them separate; label which type this is |
