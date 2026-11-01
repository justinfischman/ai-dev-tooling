# ADR-0017: Canonical tool references and shapes at contract boundaries

- **Status:** Accepted
- **Date:** 2026-11-01
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Agents, hooks and plugins named tools with strings such as `client:shell` and `mcp:fs.read`, and hook handlers saw `tool.name`, `tool.input` and `tool.result` in each client's own spelling and shape. Every consumer ended up branching on the client or hard-coding native names. [ADR-0004](0004-dependency-closure-and-capability-groups.md) and [ADR-0012](0012-hooks-as-seventh-kind.md) fixed the selector forms.

## Decision

- **One catalog.** `src/contracts/tools.yaml` is the only source of canonical tool ids and their canonical `input`/`result` fields. `src/definitions/tools-catalog.ts` is generated from it (`npm run generate:tools`).
- **One reference form.** Contract implementers write `$tools.<id>` or `$tools.mcp.<server>.<operation>`, or use the generated `Tools` catalog in code. They never branch on the client and never write native tool names, input shapes or result shapes. `client:`/`mcp:` strings are removed and do not coexist with the new form.
- **Profiles own the mapping.** Each `src/harnesses/*.yaml` maps catalog ids to native names (`tools.operations`), the MCP name template (`tools.mcp.native`) and canonical fields to native paths (`tools.io`, with `unmapped` for a side the client does not expose).
- **Envelope.** `tool.name` is the catalog id or `mcp.<server>.<operation>`, derived by the runner from the native name; `tool.input`, `tool.result` and `tool.error` are canonical; raw client values are kept one version in `tool.native`, the only view of an opaque tool. `rewrite-output` returns the canonical result and the runner rebuilds the native one; planning rejects it where `io.<id>.result` is not mapped.
- **Guards.** `npm run check` fails on an unmapped catalog tool, an unmapped `io` side, a native name or old selector string quoted in `src/` or `bundled/` code, and a stale generated file or `docs/tool-names.md`. Tests use a fake profile, never a real one.

## Consequences

- Breaking: bundled and user definitions must use `$tools.…`; hook handlers read the canonical envelope (`schemaVersion` 2).
- Only `shell` and `read` have canonical fields so far (the ones with captured payloads); other tools are opaque and handlers read `tool.native`.
- This supersedes the selector parts of ADR-0004 and ADR-0012; neither is rewritten.
