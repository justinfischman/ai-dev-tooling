# ADR-0018: Tool shapes belong to their owners

- **Status:** Accepted
- **Date:** 2026-11-01
- **Authors:** Justin Fischman

## Context

The catalog-only decision in [ADR-0017](0017-canonical-tool-references-and-shapes.md) cannot describe an open-ended set of MCP operations or tools provided by only one client. Repeating every server's descriptors in every profile would create competing definitions.

## Decision

- Shared built-ins are defined once in `src/contracts/tools.yaml`. Their generated `Tools` catalog remains the typed code interface for built-ins.
- A profile defines its additional client-provided tools under `tools.defined`, including canonical fields, native names and io paths. Its ids cannot collide with catalog ids. Identical fields across profiles are accepted; conflicting fields fail profile loading, with promotion to the shared catalog as the resolution. Loading an external profile compares it with bundled profiles, not every external file on disk.
- An MCP package defines its operation shapes under `MCP.yaml` `tools`. Canonical ids are `mcp.<server>.<operation>`. Published schemas supply the supported fields; unsupported or unverified fields remain native. These descriptors are a canonical view, not a complete invocation schema.
- `ToolRegistry` merges these owners. Rendering extends the profile registry with the selected dependency closure's MCP descriptors. Hooks depend only on the `ToolDescriptorSet` interface, preserving the module boundary.
- Profiles carry one generic `tools.mcp.io` mapping. `inputRoot` lists roots of argument objects; explicit input field paths override it. Result fields map to native paths without listing servers or operations. Profiles never own MCP descriptors.
- The installed `hook.json` carries `mcpIo` and `mcpTools` only when there is a generic mapping and the selected closure declares operations. Unknown operations remain opaque. Missing or unmapped required fields keep a canonical side opaque; optional fields may be omitted. Rewrite planning requires every required result field to be mapped.
- A string-array path such as `blocks[*].value` joins string leaves with a newline. Rewriting normalizes matching blocks into the first one while preserving nonmatching content and outer metadata. It requires an existing matching block; profiles must map redundant native copies consistently. Live captures validate model-visible paths before shipped mappings are enabled.
- Tool references and the canonical envelope remain as decided in ADR-0017. The envelope remains version 2 and the additive runner configuration remains version 1.

## Consequences

This supersedes only ADR-0017's catalog-only ownership claim; that accepted record is retained unchanged. MCP server lists cannot grow into per-profile schema tables. Operations without descriptors or verified client mappings remain opaque rather than receiving guessed shapes. Initial bundled MCP descriptors have [published source evidence](../../plans/results/tool-schema-sources.md); catalog extensions and client mappings still require live captures.

Tests exercise synthetic profiles and the full selected-closure install-to-runner path. Real-profile coverage and temporary install/idempotence/remove validation belong in package scripts. The separate fake-profile test migration continues to remove older tests that violate this policy.
