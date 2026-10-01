---
name: github-operations
description: "Official GitHub MCP server (requires running Docker and exported GITHUB_TOKEN). Configure and use this tool through a bundled portable MCP installer."
---

# Github Operations

Use this skill for official github mcp server (requires running docker and exported github_token).

## Setup and runtime

Prerequisites: Node.js 20+, running Docker, and an exported GITHUB_TOKEN. Never copy token values into configuration.

Resolve all resource paths against this installed skill directory, not the user's project. Read [the server declaration](mcp.json). `npx skills` copies these resources; it does not register MCP servers. If the client already exposes this server, use its tools directly.

Otherwise, when MCP setup is requested or authorized, run the bundled installer from this skill directory, substituting the actual project and supported client:

```sh
node bin/ai-dev-tooling.mjs mcp add github --agent claude-code --project /absolute/project/path --dry-run
node bin/ai-dev-tooling.mjs mcp add github --agent claude-code --project /absolute/project/path
```

Supported clients: `claude-code`, `cursor`, `gemini-cli`, `opencode`. Use `--global` instead of `--project` for user scope. Review conflicts; use `--force` only when replacement is authorized. The installer preserves unrelated configuration and backs up existing files. Reconnect the client after registration and verify that tools are available before relying on them. Do not claim runtime installation, authentication, or a live connection based on configuration alone.

For unsupported clients, adapt the bundled declaration through that client's documented MCP setup. Never invent tool APIs. If setup is unavailable, report the dependency and continue only work that does not require it.
