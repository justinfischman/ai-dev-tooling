<!-- Portable skill; edit this capsule directly. -->

# Standard Agent Frontmatter Reference

| Field | Purpose | Values |
|-------|---------|--------|
| `name` | Agent identifier | kebab-case string matching the Markdown filename |
| `description` | General capabilities and invocation context | Nonempty description; include relevant triggers |
| `skills` | Task knowledge dependencies | YAML array of skill names |
| `rules` | Standards dependencies or inline constraints | YAML array of rule names or `{inline: "text"}` objects |
| `agents` | Delegated role dependencies | YAML array of agent names |
| `mcp` | Explicit server dependencies | YAML array of server names |
| `model` | Model tier override | `light`, `standard`, `reasoning` — omit to inherit |
| `tools` | Restrict available capabilities | Configured `server.local-tool` or documented portable client-operation selector; resolve exact live identifier/schema without widening scope |

All new actors explicitly include `name`, `description`, `skills`, `rules`, `tools`, and `agents`; empty lists are meaningful. `capabilities` prose cannot replace `tools`. Use JSON-compatible `tool_requirements` (required and conditional groups), `inputs`, `outputs`, `resources`, and `permissions` when scope/availability needs precision. Client projection preserves those contracts as instructions rather than guessing native permission flags. Qualified selectors declare MCP dependencies; importing configuration does not prove live availability. Portable unqualified selectors require a documented binding contract and actual advertised equivalent.
