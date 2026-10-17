---
name: shell-execution
description: Run shell commands and manage background development processes through the Bash MCP server.
keywords:
  - shell
  - execution
input_schema:
  type: object
  properties:
    command:
      type: string
      description: Requested command.
    working_directory:
      type: string
      description: Explicit execution directory.
    timeout:
      type: number
      description: Requested execution time limit.
    background:
      type: boolean
      description: Whether managed background execution is needed.
  required:
    - command
mcp:
  - bash
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Shell Execution

## Input

- **command**: Requested command.
- **working_directory**: Explicit execution directory.
- **timeout**: Requested execution time limit.
- **background**: Whether managed background execution is needed.


Use this skill for shell commands or background processes requested by the user.

## Setup

Requires Node.js and npm. Register the `bash` server from [mcp.json](mcp.json) using your client's MCP settings, then reconnect. The universal installer merges this declaration into ~/.agents/mcp.json; it does not register or start the server in a client. No repository checkout is required.

## Workflow

1. Confirm the command, working directory, and requested operation. This server runs with the local user's privileges; it provides no sandbox or read-only mode.
2. Execute the authorized foreground command through the actor’s permitted process operation, with an explicit working directory and timeout. If an essential execution control is unavailable, explain the dependency and do not claim execution. Quote values safely and never construct commands from untrusted input.
3. Require managed background execution for a requested long-running process; if unavailable, explain the missing process-management dependency rather than starting an unmanaged process. Retain the task-owned process identifier, wait for its result, and stop only processes started for this task.
4. Report exit status and relevant output. Read saved overflow output only when needed; keep credentials out of commands and reports.

Server documentation: [tinywind/bash-mcp](https://github.com/tinywind/bash-mcp).

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
