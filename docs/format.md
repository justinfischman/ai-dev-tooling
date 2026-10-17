# Installable source format

A source is a local directory (including a cloned repository). It must contain at least one item:

```text
collection/
  agents/example.md
  agents/resources/example/...    # optional
  skills/example/SKILL.md
  skills/example/references/...
  skills/example/templates/...
  rules/example/SKILL.md
  mcp/servers.json
  AGENTS.md                      # authoring policy; not installed
```

Agent entrypoints are Markdown only:

```yaml
---
name: example
description: Investigate a project and report findings.
skills: [summarize]
rules: [cite-evidence, {inline: "Ask before publishing."}]
tools: [discover_tools, read_resource, filesystem.read_text_file, delegate_agent, wait_agent_result]
agents: [reviewer]
mcp: [filesystem]
---
```

An agent is an actor. Follow frontmatter with its motivation, scope, approach, available capabilities, skill selection, and clear expected output. Bundled actors are self-contained Markdown files; reusable procedures and supporting resources belong to skills. Bundled and newly authored actors explicitly declare `name`, `description`, `skills`, `rules`, `tools`, and `agents`, including empty arrays. `tools` contains configured `server.local-tool` selectors or documented portable client-operation selectors; vague `capabilities` metadata cannot replace it. The parser still accepts omitted optional lists from legacy external collections. Bundled `tool_requirements`, `inputs`, `outputs`, `resources`, and `permissions` make required versus conditional operations and scope inspectable. These are JSON-compatible metadata preserved into generated instructions; they do not configure native tool permissions. OpenCode and Claude Code translate `tools` into native permissions or allowlists; see [client compatibility](client-compatibility.md). See [the equipment audit](agent-equipment.md) for the complete role matrix and binding model. Names are lowercase slugs and must match the file/folder. Fields shown as lists must be YAML arrays. Skill entrypoints require `name`, `description`, `keywords` (strings), and `input_schema` (a JSON Schema object):

```yaml
---
name: summarize
description: Summarize a project's architecture.
keywords: [project, architecture]
input_schema:
  type: string
mcp: [workspace]
---
```

A skill is a procedure. Follow frontmatter with the accepted input, numbered steps that transform it, and an expected output. The executing actor uses tools according to their advertised instructions; a skill is not a separate actor. Reusable knowledge can live in references, but the skill entrypoint must explain how to apply it. Bundled skills describe required operations and evidence without fixed actor IDs, actor dependencies or runtime tool calls. Ordinary procedures remain directly actionable within actor permissions; unmet work becomes a neutral request. Workflow skills may consume prior results and return the next ready requests, preserving restrictions, prerequisite ordering and parallel readiness. Actors choose available equipped executors and exact tools. Authoring templates may demonstrate actor frontmatter because that is their output contract. Rule capsules require `name`, `description`, and `keywords`; `input_schema` is forbidden. Rules may set client-scoped `metadata` keys: `claude-code/paths` (a glob list) or `claude-code/on-demand: true` controls how Claude Code loads them, and other clients ignore both. Datetimes use `{type: string, format: date-time}`. All entrypoints require a nonempty body.

Agents, skills, and rules may declare `agents`, `skills`, `rules`, and `mcp` dependencies. Qualified tools on agents infer server dependencies; unqualified tools do not. Slugs in `rules` refer to rule capsules; prose containing whitespace is inline text. Prefer `{inline: "text"}` to remove ambiguity. Every dependency must exist in the same source. Cycles are allowed and each item installs once.

MCP JSON files use the standard wrapper:

```json
{"mcpServers":{"workspace":{"command":"npx","args":["-y","@modelcontextprotocol/server-filesystem","${WORKSPACE_ROOT}"]}}}
```

Local servers need `command`; `args` are strings and `env` values are strings. Remote servers need an HTTP(S) `url`; header values are strings. Do not combine command and URL transports. Duplicate server keys across source files fail. Compatible extensions and placeholders are preserved. The reserved literal `${AI_DEV_TOOLING_HOME}` in local `command`, `args`, or `env` string values resolves to the absolute installed universal root during explicit client connection. Paths containing spaces stay a single argument. Other environment placeholders retain their client-specific behavior; this is not general environment interpolation. The reserved literal is rejected in other fields rather than written unresolved to client configuration.

Skill/rule capsules are copied with all resources. External collections may use optional agent resources under `agents/resources/<name>/`. The bundled collection keeps agents as single Markdown files and places procedural resources inside skills. Markdown local links must resolve inside the owning item or a declared dependency; source symlinks, special files, traversal, missing resources, and undeclared cross-item links fail. Unknown ancillary root files are ignored. Arbitrary remote source acquisition is outside this version's scope. Explicit client adapters are documented in [client compatibility](client-compatibility.md).

## Collection normalization

The packaged collection retains compatible extra frontmatter, including historical discovery and workflow metadata. Required canonical fields and dependencies remain validated; extra metadata does not waive the contract. Legacy `dependencies` declarations are translated into typed `skills`, `rules`, `agents`, or `mcp` fields as appropriate. Constraint capsules live under `rules/`; task instructions live under `skills/`. Input schemas must describe the procedure’s actual accepted input; a string prompt is appropriate when the procedure accepts task text. `bundled/` is the sole active collection; obsolete archives and duplicate installers have been removed.


## Bundled catalog migration

The bundled collection uses focused role IDs; task procedures remain independently installable skills. Outdated Devlang workflow capsules have been removed. The `devlang` interpreter and its read-only MCP lookup remain available for request interpretation; ordinary planning and execution procedures handle the resulting task.

| Actor | Primary procedures |
| --- | --- |
| code-repository-analyzer | answer-question, deep-context, read/search/trace/impact procedures, project-summary |
| change-planner | analyze-and-plan, decompose-task, validate-plan |
| change-coordinator | execute-plan |
| software-engineer | write-code, refactor |
| test-engineer | write-tests, review-test-coverage |
| documentation-maintainer | update-docs |
| dependency-maintainer | manage-packages |
| code-reviewer | code-review, validate, change-audit, review-proposal |
| security-auditor | veracode-compliance, review-security |
| architecture-reviewer | review-architecture |
| performance-reviewer | review-performance |
| requirements-reviewer | review-requirements |
| agent-author | improve-agents, project-advisor-generator |
| general-purpose | handle-general-task |
| codebase-graph-scout | scout-codebase-graph |
| codebase-graph-analyzer | verify-codebase-graph |
| codebase-graph-auditor | audit-codebase-graph |

Every actor imports `agent-collaboration`: tool discovery, precise handoffs, scoped ownership, prerequisite waits, and evidence review. Applying an imported skill is not a recursive actor dispatch. Tool selectors and declared actor catalogs guide runtime matching; clients supply actual tool permissions and available equipped executors. Generic skill selection does not install a fixed actor roster. Selection installs the declared transitive dependency closure, including any required MCP configuration; availability must still be checked at execution time.

Disconnect affected old client selections, remove obsolete universal selections, then install and connect replacement actor IDs. Existing external collections and optional agent resources remain supported.

## Skill execution and installation

All bundled procedures import `rule:skill-execution`, which owns the neutral work-request/result contract. The full [74-skill audit](skills-audit.md) records entrypoint and resource coverage. Skill IDs identify procedures; `agents` in actor frontmatter supplies default installed catalog choices, while actual routing belongs to the orchestrator and shared collaboration rule. Bundled skill selection installs procedural/rule dependencies and intentional connector configuration, with no actor dependencies. External collections may still declare actor dependencies under the supported universal format.
