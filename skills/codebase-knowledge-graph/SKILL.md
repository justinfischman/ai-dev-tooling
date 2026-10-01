---
name: codebase-knowledge-graph
description: "Codebase Memory Knowledge Graph MCP server for semantic & structural code analysis. Configure and use this tool through a bundled portable MCP installer."
---

# Codebase Knowledge Graph

Use this skill for codebase memory knowledge graph mcp server for semantic & structural code analysis.

## Setup and runtime

Prerequisites: Node.js 20+ and the separately installed codebase-memory-mcp executable on PATH.

Resolve all resource paths against this installed skill directory, not the user's project. Read [the server declaration](mcp.json). `npx skills` copies these resources; it does not register MCP servers. If the client already exposes this server, use its tools directly.

Otherwise, when MCP setup is requested or authorized, run the bundled installer from this skill directory, substituting the actual project and supported client:

```sh
node bin/ai-dev-tooling.mjs mcp add codebase-memory-mcp --agent claude-code --project /absolute/project/path --dry-run
node bin/ai-dev-tooling.mjs mcp add codebase-memory-mcp --agent claude-code --project /absolute/project/path
```

Supported clients: `claude-code`, `cursor`, `gemini-cli`, `opencode`. Use `--global` instead of `--project` for user scope. Review conflicts; use `--force` only when replacement is authorized. The installer preserves unrelated configuration and backs up existing files. Reconnect the client after registration and verify that tools are available before relying on them. Do not claim runtime installation, authentication, or a live connection based on configuration alone.

For unsupported clients, adapt the bundled declaration through that client's documented MCP setup. Never invent tool APIs. If setup is unavailable, report the dependency and continue only work that does not require it.
