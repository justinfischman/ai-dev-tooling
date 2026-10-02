---
name: filesystem-access
description: "Read, search, and edit files within explicitly allowed directories through the official Filesystem MCP server."
---

# Filesystem Access

Use this skill when working with files through the Filesystem MCP server.

## Setup

Requires Node.js and npm. Choose an existing absolute directory for this task and configure `FILESYSTEM_ROOT` in your MCP client's environment-variable interpolation mechanism. Register [mcp.json](mcp.json), then reconnect. If the client does not interpolate `${FILESYSTEM_ROOT}` in arguments, replace that argument with the selected absolute directory in its local configuration. Do not launch with an unresolved placeholder or grant the entire home directory by default.

Skills CLI delivers the declaration; it does not register the server. Clients supporting MCP Roots can override the configured directories, so inspect the effective scope after connecting.

## Workflow

1. Call `list_allowed_directories` and confirm the requested files fall within the effective scope.
2. Read or search only relevant files. Check existing contents before edits; preserve unrelated changes.
3. Write, move, or delete only as authorized by the task. The server's directory restriction does not make permitted files read-only.
4. Verify the result and report changes. Do not expand access to bypass a denied path.

Server documentation: [official Filesystem MCP server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem).
