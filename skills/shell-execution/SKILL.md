---
name: shell-execution
description: "Run shell commands and manage background development processes through the Bash MCP server."
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Shell Execution

Use this skill for shell commands or background processes requested by the user.

## Setup

Requires Node.js and npm. Register the `bash` server from [mcp.json](mcp.json) using your client's MCP settings, then reconnect. Skills CLI delivers this declaration; it does not register or start the server. No repository checkout is required.

## Workflow

1. Confirm the command, working directory, and requested operation. This server runs with the local user's privileges; it provides no sandbox or read-only mode.
2. Discover the Bash integration’s foreground shell-execution capability (often named `run`), then invoke its exact advertised identifier/schema and execution method with an explicit working directory and timeout when supported. If an essential execution control is unavailable, explain the dependency and do not claim execution. Quote values safely and never construct commands from untrusted input.
3. Discover its background-process capability (often named `run_background`) for a requested long-running process; if unavailable, explain the missing process-management dependency rather than starting an unmanaged process. Use the exact advertised identifier/schema and execution method; retain its identifier and stop only processes started for this task.
4. Report exit status and relevant output. Read saved overflow output only when needed; keep credentials out of commands and reports.

Server documentation: [tinywind/bash-mcp](https://github.com/tinywind/bash-mcp).
