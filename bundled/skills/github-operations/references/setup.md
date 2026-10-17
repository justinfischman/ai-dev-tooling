## Setup and runtime

Prerequisites: Node.js 20+, running Docker, and an exported GITHUB_TOKEN. Never copy token values into configuration.

Resolve all resource paths against this installed skill directory, not the user's project. Read [the server declaration](<../../../mcp/github/MCP.yaml>). The universal installer copies these resources and merges declared MCP configurations into ~/.agents/mcp.json; client registration remains separate. The actor binds required operations through its current tool schemas and permissions; this setup resource describes connection prerequisites, not runtime calls.

When MCP setup is requested or authorized, use the installed universal CLI. Installing this skill also installs its declared MCP dependency. Select a supported client and review the dry run before connecting:

```sh
ai-dev-tooling install --bundled skill:github-operations
ai-dev-tooling connect claude-code skill:github-operations --dry-run
ai-dev-tooling connect claude-code skill:github-operations
```

Use `mcp:github` as the selection when only the server configuration is needed. Supported clients are `claude-code`, `opencode`, `codex`, `chatgpt-desktop`, and `claude-desktop`; client capabilities and manual export requirements vary. The universal root defaults to `~/.agents`; `--home` and `--user-home` allow isolated previews. The CLI preserves unrelated configuration and rejects unmanaged collisions or changed managed content.

Restart or reconnect the client as required and verify that tools are available before relying on them. Configuration does not install server runtimes, authenticate accounts, or establish a live connection. Use the client’s documented setup for capabilities requiring manual configuration. Never invent tool APIs. If setup is unavailable, report the dependency and continue only work that does not require it.
