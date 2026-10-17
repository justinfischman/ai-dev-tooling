## Setup and runtime

Prerequisites: Node.js 20+ and the separately installed codebase-memory-mcp executable on PATH.

Resolve all resource paths against this installed skill directory, not the user's project. Read [the server declaration](<../../../mcp/codebase-memory-mcp/MCP.yaml>). The universal installer copies these resources and merges declared MCP configurations into ~/.agents/mcp.json; client registration remains separate. The actor binds required operations through its current tool schemas and permissions; this setup resource describes connection prerequisites, not runtime calls.

When MCP setup is requested or authorized, use the installed universal CLI. Installing this skill also installs its declared MCP dependency. Select a supported client and review the dry run before connecting:

```sh
ai-dev-tooling install --bundled skill:codebase-knowledge-graph
ai-dev-tooling connect claude-code skill:codebase-knowledge-graph --dry-run
ai-dev-tooling connect claude-code skill:codebase-knowledge-graph
```

Use `mcp:codebase-memory-mcp` as the selection when only the server configuration is needed. Supported clients are `claude-code`, `opencode`, `codex`, `chatgpt-desktop`, and `claude-desktop`; client capabilities and manual export requirements vary. The universal root defaults to `~/.agents`; `--home` and `--user-home` allow isolated previews. The CLI preserves unrelated configuration and rejects unmanaged collisions or changed managed content.

Restart or reconnect the client as required and verify that tools are available before relying on them. Configuration does not install server runtimes, authenticate accounts, or establish a live connection. Use the client’s documented setup for capabilities requiring manual configuration. Never invent tool APIs. If setup is unavailable, report the dependency and continue only work that does not require it.
