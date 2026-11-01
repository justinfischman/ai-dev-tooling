# Hooks design

This proposal was superseded by the implementation. Do not use the original text; it is replaced by:

Canonical tool identities are stable references; providers own argument/result schemas. Envelope schemaVersion 3 carries native JSON in `tool.input`, `tool.result` and `tool.error`, including unknown tool identities. Consumer boundary adapters interpret payloads and construct complete native `updatedOutput` replacements. The runner transports replacements without rebuilding fields. Runner config schemaVersion 2 requires reinstalling hooks together with compatible handlers. Event/outcome/effect support checks remain in force. See [ADR-0020](adr/0020-canonical-identity-native-payloads.md).

- [ADR-0012: Hooks as a seventh canonical kind](adr/0012-hooks-as-seventh-kind.md): the decision, non-goals and results.
- [definitions.md](definitions.md): the `hook` format and `HOOK.yaml` fields.
- [harness-transforms.md](harness-transforms.md): the profile `hooks` block (modes, selector mapping, runner mapping data).
- [client-compatibility.md](client-compatibility.md): how each client runs hooks.
- [ARCHITECTURE.md](ARCHITECTURE.md): objects, runner and merge strategies.
- `plans/hooks/`: the research, event matrix, canonical design and object design behind the implementation.

Owner-defined tool shapes and registry behavior are recorded in [ADR-0018](adr/0018-tool-shapes-belong-to-their-owners.md), which supersedes the catalog-only ownership part of ADR-0017.
