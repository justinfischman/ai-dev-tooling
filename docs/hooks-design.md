# Hooks design

This proposal was superseded by the implementation. Do not use the original text; it is replaced by:

Hook handlers receive the canonical envelope (`schemaVersion` 2): `tool.name` is the catalog id (or `mcp.<server>.<operation>`), `tool.input`, `tool.result` and `tool.error` are canonical, and the raw client values are `tool.native`. Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](tool-names.md)); no definition, hook or code writes a native tool name or branches on the client.

- [ADR-0012: Hooks as a seventh canonical kind](adr/0012-hooks-as-seventh-kind.md): the decision, non-goals and results.
- [definitions.md](definitions.md): the `hook` format and `HOOK.yaml` fields.
- [harness-transforms.md](harness-transforms.md): the profile `hooks` block (modes, selector mapping, runner mapping data).
- [client-compatibility.md](client-compatibility.md): how each client runs hooks.
- [ARCHITECTURE.md](ARCHITECTURE.md): objects, runner and merge strategies.
- `plans/hooks/`: the research, event matrix, canonical design and object design behind the implementation.
