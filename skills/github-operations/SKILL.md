---
name: github-operations
description: "Use GitHub tools through the official MCP server; configure its connection when requested."
---

# Github Operations

Prerequisites: Node.js 20+, running Docker, and exported GITHUB_TOKEN. Never copy token values into configuration.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.
