# Hooks design

This proposal was superseded by the implementation. Do not use the original text; it is replaced by:

Hook handlers receive the canonical envelope (`schemaVersion` 2): `tool.name` is the catalog id (or `mcp.<server>.<operation>`), `tool.input`, `tool.result` and `tool.error` are canonical, and the raw client values are `tool.native`. Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](tool-names.md)); no definition, hook or code writes a native tool name or branches on the client. `$tools.<id>` also resolves for a tool a profile defines (`tools.defined`), only where that profile defines it; and `tool.input`/`tool.result` of `mcp.<server>.<operation>` are canonical when the installed MCP definition declares the operation's `tools` and the profile maps `tools.mcp.io`, using descriptors that planning puts into `hook.json` for the servers in the install.

- [ADR-0012: Hooks as a seventh canonical kind](adr/0012-hooks-as-seventh-kind.md): the decision, non-goals and results.
- [definitions.md](definitions.md): the `hook` format and `HOOK.yaml` fields.
- [harness-transforms.md](harness-transforms.md): the profile `hooks` block (modes, selector mapping, runner mapping data).
- [client-compatibility.md](client-compatibility.md): how each client runs hooks.
- [ARCHITECTURE.md](ARCHITECTURE.md): objects, runner and merge strategies.
- `plans/hooks/`: the research, event matrix, canonical design and object design behind the implementation.

Owner-defined tool shapes and registry behavior are recorded in [ADR-0018](adr/0018-tool-shapes-belong-to-their-owners.md), which supersedes the catalog-only ownership part of ADR-0017.
