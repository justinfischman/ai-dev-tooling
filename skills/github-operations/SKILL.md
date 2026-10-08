---
name: github-operations
description: "Use GitHub tools through the official MCP server; configure its connection when requested."
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Github Operations

Prerequisites: Node.js 20+, running Docker, and exported GITHUB_TOKEN. Never copy token values into configuration.

This capsule intentionally targets its named integration. Discover that integration’s required capabilities in the current client and invoke only the exact advertised identifier/schema through its supported execution method. If unavailable, explain the dependency and use an authorized alternative only when it preserves the requested behavior; otherwise continue independent work. Never infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.
