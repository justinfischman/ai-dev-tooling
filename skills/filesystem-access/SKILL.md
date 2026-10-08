---
name: filesystem-access
description: "Read, search, and edit files within explicitly allowed directories through the official Filesystem MCP server."
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Filesystem Access

Use this skill when working with files through the Filesystem MCP server.

## Setup

Requires Node.js and npm. Choose an existing absolute directory for this task and configure `FILESYSTEM_ROOT` in your MCP client's environment-variable interpolation mechanism. Register [mcp.json](mcp.json), then reconnect. If the client does not interpolate `${FILESYSTEM_ROOT}` in arguments, replace that argument with the selected absolute directory in its local configuration. Do not launch with an unresolved placeholder or grant the entire home directory by default.

Skills CLI delivers the declaration; it does not register the server. Clients supporting MCP Roots can override the configured directories, so inspect the effective scope after connecting.

## Workflow

1. Discover the Filesystem integration’s allowed-directory listing capability (often named `list_allowed_directories`) and invoke its exact advertised identifier/schema through the current client’s supported execution method. Confirm requested files fall within the effective scope. If effective scope cannot be established, explain the missing capability and do not access those files.
2. Read or search only relevant files. Check existing contents before edits; preserve unrelated changes.
3. Write, move, or delete only as authorized by the task. The server's directory restriction does not make permitted files read-only.
4. Verify the result and report changes. Do not expand access to bypass a denied path.

Server documentation: [official Filesystem MCP server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem).
