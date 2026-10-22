# Canonical definition format

The seven canonical definitions are **skills, rules, MCPs, plugins, commands,
agents, and hooks** (hooks are definition-only until rendering lands). Each has a distinct TypeScript interface, YAML document schema, and
package layout. The complete field definitions, required/optional folders, examples,
and translation flow are in [Definition types and package layouts](definitions.md).

The authoritative machine-readable contracts are `src/contracts/<kind>.yaml`.
Inspect a contract with `ai-dev-tooling describe <kind>`. The bundled collection
uses these exact layouts:

```text
bundled/
├── skills/<name>/SKILL.yaml
├── rules/<name>/RULE.yaml
├── mcp/<name>/MCP.yaml
├── plugins/<name>/PLUGIN.yaml
├── commands/<name>/COMMAND.yaml
├── agents/<name>/AGENT.yaml
└── hooks/<name>/HOOK.yaml
```

Skills own procedures and input contracts. Rules own constraints and activation.
MCP definitions own transports. Plugins reference components. Commands own invocable
prompts and arguments. Agents own actor instructions and capabilities. Hooks own an
event, a tool selector, effects, and a command handler. Shared
identity and typed dependencies do not replace those kind-specific contracts.

A definition has one canonical record. Supporting resources stay inside its package;
cross-definition links require dependencies. Native harness files are generated
outputs. Collections cannot supply or override harness profiles or definition
contracts. Generic source entrypoints and duplicate archives are not supported.
