## Setup and runtime

Prerequisites: Node.js 20+ and the separately installed codebase-memory-mcp executable on PATH.

Resolve all resource paths against this installed skill directory, not the user's project. Read [the server declaration](../mcp.json). `npx skills` copies these resources; it does not register MCP servers. If the client advertises the needed capability from this integration, use its exact identifier, schema, and execution method (including any required wrapper). A registered server name is not a callable tool.

Otherwise, when MCP setup is requested or authorized, use an advertised, permitted shell capability and verify the declared Node.js/npm prerequisites. Conditional CLI example for the bundled installer and its supported client adapters: run from this installed skill directory, substituting the actual project and supported client. These executable arguments are the installer’s interface, not model-callable tool names:

```sh
node bin/ai-dev-tooling.mjs mcp add codebase-memory-mcp --agent claude-code --project /absolute/project/path --dry-run
node bin/ai-dev-tooling.mjs mcp add codebase-memory-mcp --agent claude-code --project /absolute/project/path
```

Supported clients: `claude-code`, `cursor`, `gemini-cli`, `opencode`. Use `--global` instead of `--project` for user scope. Review conflicts; use `--force` only when replacement is authorized. The installer preserves unrelated configuration and backs up existing files. Reconnect the client after registration and verify that tools are available before relying on them. Do not claim runtime installation, authentication, or a live connection based on configuration alone.

For unsupported clients, adapt the bundled declaration through that client's documented MCP setup. Never invent tool APIs. If setup is unavailable, report the dependency and continue only work that does not require it.
