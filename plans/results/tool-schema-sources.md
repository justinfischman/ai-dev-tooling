# Initial MCP descriptor sources

Reviewed 2026-11-01. These are published-schema observations, not live client captures. Canonical descriptors live only in their `MCP.yaml` owners; this record keeps provenance and limits.

| Owner | Published source | Scope |
|---|---|---|
| `bundled/mcp/bash/MCP.yaml` | [bash-mcp tool list and handlers](https://github.com/tinywind/bash-mcp/blob/main/index.js) | Foreground/background command and process management; results remain the server's text, including any serialized JSON. |
| `bundled/mcp/filesystem/MCP.yaml` | [filesystem read schemas and handlers](https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/server.ts) | Text read plus its deprecated alias; primitive path input and text result. |
| `bundled/mcp/github/MCP.yaml` | [GitHub search schemas and handlers](https://github.com/github/github-mcp-server/blob/main/pkg/github/search.go) | Code/repository search; supported primitive input fields and the text response. |

Sources use upstream `main`, inspected on the date above; they are not immutable revision pins. No service was launched. The Bash package identity is corroborated by the upstream README's `npx bash-mcp` instructions. Local network access could not retrieve registry metadata or commit IDs, so the transport remains unchanged and that verification is not claimed.

The current field contract supports string, integer and boolean, not arbitrary JSON schemas. Upstream number-valued timeout/head/tail, arrays and nested structured results are intentionally omitted instead of narrowed or guessed. Canonical fields are a supported view, not a complete invocation schema; omitted values remain in `tool.native`. Other operations remain opaque until their owners declare shapes.

No shipped profile enables `tools.mcp.io` yet. Descriptors alone do not prove the client's native hook payload paths. Capture those before adding mappings. Multi-block rewriting normalizes text blocks; live checks must also verify redundant model-visible/structured copies before enabling rewrite-output for a real client.
