---
name: shell-execution
description: "Run shell commands and manage background development processes through the Bash MCP server."
---

# Shell Execution

Use this skill for shell commands or background processes requested by the user.

## Setup

Requires Node.js and npm. Register the `bash` server from [mcp.json](mcp.json) using your client's MCP settings, then reconnect. Skills CLI delivers this declaration; it does not register or start the server. No repository checkout is required.

## Workflow

1. Confirm the command, working directory, and requested operation. This server runs with the local user's privileges; it provides no sandbox or read-only mode.
2. Use `run` with an explicit working directory and timeout. Quote values safely and never construct commands from untrusted input.
3. Use `run_background` for a requested long-running process; retain its identifier and stop only processes started for this task.
4. Report exit status and relevant output. Read saved overflow output only when needed; keep credentials out of commands and reports.

Server documentation: [tinywind/bash-mcp](https://github.com/tinywind/bash-mcp).
