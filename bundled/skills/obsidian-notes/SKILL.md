---
name: obsidian-notes
description: Search, read, and update an Obsidian vault through the Local REST API plugin’s built-in
  MCP endpoint.
keywords:
  - obsidian
  - notes
input_schema:
  type: object
  properties:
    vault_target:
      type: string
      description: Note path, query, or section.
    operation:
      type: string
      description: Read, search, or authorized update.
  required:
    - vault_target
mcp:
  - obsidian
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Obsidian Notes

## Input

- **vault_target**: Note path, query, or section.
- **operation**: Read, search, or authorized update.


Use this skill to search, read, or update notes in the connected Obsidian vault.

## Setup

Requires Node.js/npm and a running Obsidian instance with the Local REST API plugin's built-in MCP endpoint enabled at `https://127.0.0.1:27124/mcp/`.

Register [mcp.json](mcp.json) in your MCP client. Configure `OBSIDIAN_AUTH_HEADER` as `Bearer <your plugin API key>` and `OBSIDIAN_CA_CERT` as the absolute path to the plugin's trusted certificate. Use your client's environment interpolation or secret settings; never commit the key. If interpolation is unsupported, adapt the local client configuration before connecting. The `mcp-remote` bridge substitutes environment references in headers. Keep TLS validation enabled; `NODE_EXTRA_CA_CERTS` trusts the specified certificate.

The universal installer installs this declared MCP configuration automatically; client registration through `connect` is separate and it does not enable the plugin, supply credentials, or establish a connection. No repository checkout is required.

## Workflow

1. Inspect the connected server's available tools and confirm the intended vault.
2. Search narrowly and read the relevant notes before changing them.
3. Preserve existing content, frontmatter, links, and note organization unless the task requests changes. Do not delete notes or change vault settings without task authorization.
4. Verify written notes and report their vault-relative paths. Keep API keys and private note contents out of logs.

Sources: [Obsidian Local REST API](https://github.com/coddingtonbear/obsidian-local-rest-api), [mcp-remote](https://github.com/punkpeye/mcp-remote).

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
