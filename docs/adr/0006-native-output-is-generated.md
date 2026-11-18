# ADR-0006: Native output is generated, never canonical; `embedContract` per kind

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Harness-native Markdown, JSON and TOML files are what clients read, but they cannot carry every typed
canonical field, and each harness drops different ones. Two risks follow: treating a native file as the
source (a parallel definition that drifts), and losing information that the client cannot natively
express. The first TypeScript rebuild (`47197ce`) and `0f1b081` established that native files are outputs;
`9df8a83` and `d8ab636` refined how contracts are repeated in them.

## Decision

1. Native files are generated outputs. A source collection supplies only canonical YAML packages;
   generic `tool.yaml`, Markdown entrypoints and source MCP JSON are rejected at load time.
2. Every selected definition is also written as a **byte-identical canonical YAML copy** at the
   profile's `canonicalPath`, so each harness retains all typed fields.
3. By default the rendered instruction body also embeds the canonical definition contract in a
   "Canonical definition contract" YAML block (`embedContract`, default `true`).
   A profile may set `embedContract: false` per kind to keep the text small.
   *Amended 2026-11-18:* all three shipped profiles now set it to `false` for `agent`, `skill`, `command`
   and `rule`; the canonical copy holds the contract, and native agents keep their dependency links; tools appear only in native tool fields. Rendered `test-engineer`
   (OpenCode) fell from 7131 to 3908 bytes and `write-tests` from 2827 to 2086 bytes.
4. Fields a harness cannot natively represent are preserved in the canonical copy and reported as notes.
   Unsupported transport or environment transformations fail instead of producing inert output.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Treat native files as editable sources | Creates a second source of truth and breaks ownership/drift checks. |
| Always embed the contract | `d8ab636` measured always-on rule text of 24 KB falling to 7.3 KB in a scratch pilot of the agent closure when contracts and boilerplate were not repeated. |
| Never embed the contract | Loses structured fields (permissions, requirements) from the text the model sees for agents and skills. Adopted for the shipped profiles on 2026-11-18, since the canonical copy keeps them and they duplicated data already in the instructions and frontmatter. |

## Rationale

One canonical source plus deterministic rendering makes output reproducible and checkable (golden tests,
content digests) while `embedContract` trades visibility of structured fields against token cost, per kind and per profile.

## Consequences

### Positive

- Every harness has the complete canonical record regardless of what it can map natively.
- Installed files can be verified against recorded digests.

### Negative / Accepted Trade-offs

- Items rendered without the contract rely on the canonical copy for structured fields.

### Mitigations

- Advisory notes name each preserved-but-unmapped field.

## Implementation Notes

`src/lib/render.ts` (canonical copy, `transform.embedContract !== false`), `src/types.ts` (`FileTransform.embedContract`),
`src/contracts/common.yaml`, `src/harnesses/*.yaml` (`embedContract: false` on agent, skill, command and rule).
