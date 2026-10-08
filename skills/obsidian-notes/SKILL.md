---
name: obsidian-notes
description: "Search, read, and update an Obsidian vault through the Local REST API plugin’s built-in MCP endpoint."
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Obsidian Notes

Use this skill to search, read, or update notes in the connected Obsidian vault.

## Setup

Requires Node.js/npm and a running Obsidian instance with the Local REST API plugin's built-in MCP endpoint enabled at `https://127.0.0.1:27124/mcp/`.

Register [mcp.json](mcp.json) in your MCP client. Configure `OBSIDIAN_AUTH_HEADER` as `Bearer <your plugin API key>` and `OBSIDIAN_CA_CERT` as the absolute path to the plugin's trusted certificate. Use your client's environment interpolation or secret settings; never commit the key. If interpolation is unsupported, adapt the local client configuration before connecting. The `mcp-remote` bridge substitutes environment references in headers. Keep TLS validation enabled; `NODE_EXTRA_CA_CERTS` trusts the specified certificate.

Skills CLI delivers this declaration; it does not register the server, enable the plugin, supply credentials, or establish a connection. No repository checkout is required.

## Workflow

1. Inspect the connected server's available tools and confirm the intended vault.
2. Search narrowly and read the relevant notes before changing them.
3. Preserve existing content, frontmatter, links, and note organization unless the task requests changes. Do not delete notes or change vault settings without task authorization.
4. Verify written notes and report their vault-relative paths. Keep API keys and private note contents out of logs.

Sources: [Obsidian Local REST API](https://github.com/coddingtonbear/obsidian-local-rest-api), [mcp-remote](https://github.com/punkpeye/mcp-remote).
