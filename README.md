# AI developer tooling

An npm-installable CLI that copies portable agents, skills, rules, and MCP configurations into `~/.agents`. Selecting one agent installs every declared dependency, including skills, recursive agents, named rules, and MCP servers. The installer combines server definitions into one standard `mcp.json`.

The executable, runtime, checks, tests, and active capsule helper programs are authored in strict TypeScript. Requires Node.js 20 or newer. Build and install the distributable locally:

```sh
npm install
npm run build
npm run check
npm test
npm pack
npm install --global ./justinfischman-ai-dev-tooling-0.2.0.tgz
ai-dev-tooling --help
```

The build emits the executable at `dist/src/cli.js`; run `node dist/src/cli.js --help` from the checkout after building. Installed packages include compiled JavaScript, so users do not need a TypeScript runtime.

Inspect and install a cloned collection:

```sh
ai-dev-tooling validate /path/to/collection
ai-dev-tooling list /path/to/collection
ai-dev-tooling plan /path/to/collection agent:my-agent
ai-dev-tooling install /path/to/collection agent:my-agent
ai-dev-tooling install /path/to/collection skill:one skill:two rule:my-rule
ai-dev-tooling status
```

Try a bundled actor in an isolated destination:

```sh
ai-dev-tooling install --bundled agent:code-repository-analyzer --home /tmp/demo-agents --dry-run
ai-dev-tooling install --bundled agent:code-repository-analyzer --home /tmp/demo-agents
ai-dev-tooling link agent:code-repository-analyzer --home /tmp/demo-agents --target /tmp/code-repository-analyzer.md
ai-dev-tooling remove agent:code-repository-analyzer --home /tmp/demo-agents --dry-run
```

`--home` is the `.agents` directory itself. Install everything only with explicit `--all`. Repeated identical installs are harmless; changed content requires `--update`, and source replacement requires `--replace`. Managed local edits and unmanaged collisions block overwrites. Removal preserves shared dependencies and user-modified content. Dry runs do not create the destination.

Agents are actors: each Markdown file states a mission, capabilities, imported skills, and expected output. Skills are procedures: each capsule describes a defined input, numbered steps, and an output, with references, templates, and helpers for that procedure. They describe needed operations/evidence without fixed actor rosters or runtime calls. Equipped actors execute ordinary procedures; workflows return neutral work requests and consume results while the orchestrator chooses available executors. For example, `code-repository-analyzer` applies `answer-question`, `search-code`, and `trace-dependencies` through its advertised read-only tools; `software-engineer` applies `write-code` through editing tools. Importing a skill teaches an actor how to work; it does not create another actor or grant tool permissions. Rules state constraints. MCP configurations describe tools. Installation copies configurations without starting servers or installing their runtimes. Use explicit client connections to project selected items into native discovery paths and merge their MCP settings. The bundled filesystem server's `${WORKSPACE_ROOT}` placeholder must be resolved by the client before launching its filesystem server.

Connect one or many installed items to a client:

```sh
ai-dev-tooling install --bundled agent:software-engineer skill:testing-standards
ai-dev-tooling connect opencode agent:software-engineer skill:testing-standards --dry-run
ai-dev-tooling connect opencode agent:software-engineer skill:testing-standards
ai-dev-tooling connect claude-code skill:one skill:two
ai-dev-tooling connect codex --all
ai-dev-tooling disconnect opencode agent:software-engineer skill:testing-standards
```

Clients are `opencode`, `claude-code`, `codex`, `chatgpt-desktop`, and `claude-desktop`. Connections include each selection's dependency closure. Omitted selections fail; use `--all` only when you want every installed item. `--home` chooses the universal root; `--user-home` chooses the client configuration home for isolated previews or tests. Claude desktop skills and unsupported agent/rule capabilities are manual exports. See [client compatibility](docs/client-compatibility.md) for paths and limitations. Existing global skills may already be visible to clients that discover `~/.agents/skills`. After updating universal content, reconnect to refresh generated agents, native rule files, MCP settings, and desktop exports. OpenCode and Codex agents reference installed rule capsules as needed; connections do not inline rules into global `AGENTS.md`. Bundled skills remain callable in OpenCode by ID while their descriptions stay out of each model step; generated agents name the skills relevant to their role. Disconnect affected client selections before removing their universal items.

See [source formats](docs/format.md) and [CLI behavior](docs/cli.md). The [implementation plan](plans/universal-installer-implementation-plan.md) records the work and acceptance criteria.

The active `bundled/` collection organizes the existing capabilities into 17 focused actors, 74 procedural skills, 35 rules, and 11 MCP servers. Every actor explicitly declares skills, rules, tools and distinct delegates, with required/conditional operations, resources and scope in frontmatter. The [equipment audit](docs/agent-equipment.md) records the role matrix and binding limits. All actors share a collaboration rule for tool discovery, ownership, prerequisite waits, and verified handoffs. The [all-skills audit](docs/skills-audit.md) covers all 74 capsules and 249 authored entrypoint/resource files. Agent files are self-contained; former agent instructions and output templates now belong to their task skill capsules. Standards-oriented skills teach how to apply their referenced standards, while rule capsules retain constraints. Compatible extra frontmatter is preserved. Bundled MCP configurations retain their environment placeholders; users provide the required runtimes and credentials.


The repository contains one active collection under `bundled/`, TypeScript source under `src/`, package checks under `scripts/`, and tests under `tests/`. Unused archives, duplicate examples and catalogs, and superseded capsule-specific MCP installers have been removed. Historical plans remain under `plans/`; [the TypeScript migration plan](plans/typescript-migration-plan.md) records the current layout and verification.

The [actor and skill refactor plan](plans/bundled-role-skill-refactor-plan.md) records the full catalog migration. Old task-shaped agent IDs have been replaced by role IDs: use `agent:code-repository-analyzer` for former `answer-question`, `read-files`, `search-code`, or `project-helper` selections; `agent:software-engineer` for `write-code`; `agent:test-engineer` for `write-tests`; and `agent:change-coordinator` for `execute-plan`. Their task names remain available as skills. The [format guide](docs/format.md#bundled-catalog-migration) also includes all mappings in the installed package. Existing 44 skill IDs remain selectable. Disconnect old client selections before removing their universal installations, then install and connect the new actor IDs; old actor selections are not duplicate aliases in the new bundle.


[Devlang](bundled/skills/devlang/SKILL.md) interprets shallow project/request tags through a read-only MCP lookup that batches requested definitions from the live XSD. Install and connect it explicitly:

```sh
ai-dev-tooling install --bundled skill:devlang
ai-dev-tooling connect codex skill:devlang
```

The server requires `uv` and reads `~/.devlang/schema/devlang.xsd` by default. Set `DEVLANG_SCHEMA_PATH` or provide a per-call schema override for another location. Connection resolves `${AI_DEV_TOOLING_HOME}` to the installed capsule path, including custom roots containing spaces. Installation does not launch the server. See [CLI behavior](docs/cli.md).

To refresh every installed skill selection, quote wildcard selectors so the shell does not expand them. Disconnect affected client selections first when needed, then remove and reinstall:

```sh
ai-dev-tooling disconnect codex 'skill:*'
ai-dev-tooling remove 'skill:*'
ai-dev-tooling install --bundled 'skill:*'
```

Remaining explicitly selected agents can retain required skills, rules, and MCP configurations through their dependency closures. A skills-only refresh is not a complete reset of those actor roots. Use `--home` and `--user-home` for isolated roots; these examples are instructions, not actions performed on your installation. Wildcards apply to all selector-taking commands; see [CLI behavior](docs/cli.md).
