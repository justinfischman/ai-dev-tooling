---
name: filesystem-access
description: Read, search, and edit files within explicitly allowed directories through the official
  Filesystem MCP server.
keywords:
  - filesystem
  - access
input_schema:
  type: object
  properties:
    paths:
      type: string
      description: Target paths within the allowed root.
    operation:
      type: string
      description: Read, search, write, move, or delete request.
  required:
    - paths
mcp:
  - filesystem
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Filesystem Access

## Input

- **paths**: Target paths within the allowed root.
- **operation**: Read, search, write, move, or delete request.


Use this skill when working with files through the Filesystem MCP server.

## Setup

Requires Node.js and npm. Choose an existing absolute directory for this task and configure `FILESYSTEM_ROOT` in your MCP client's environment-variable interpolation mechanism. Register [mcp.json](mcp.json), then reconnect. If the client does not interpolate `${FILESYSTEM_ROOT}` in arguments, replace that argument with the selected absolute directory in its local configuration. Do not launch with an unresolved placeholder or grant the entire home directory by default.

The universal installer merges the declared server into ~/.agents/mcp.json; client registration remains separate. Clients supporting MCP Roots can override the configured directories, so inspect the effective scope after connecting.

## Workflow

1. Establish the integration’s effective allowed directories through the actor’s permitted directory-scope inspection operation. Confirm requested files fall within the effective scope. If effective scope cannot be established, explain the missing capability and do not access those files.
2. Read or search only relevant files. Check existing contents before edits; preserve unrelated changes.
3. Write, move, or delete only as authorized by the task. The server's directory restriction does not make permitted files read-only.
4. Verify the result and report changes. Do not expand access to bypass a denied path.

Server documentation: [official Filesystem MCP server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem).

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
