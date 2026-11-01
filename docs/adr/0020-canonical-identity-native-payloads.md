# ADR-0020: Canonical tool identity and provider-owned payloads

- **Status:** Accepted
- **Date:** 2026-11-01
- **Authors:** Justin Fischman

## Context

Canonical payload schemas duplicate provider contracts. Correct result rewriting additionally requires knowledge of client wrappers and redundant structured/display copies. Keeping these mappings complete creates maintenance unrelated to the universal installer's purpose.

## Decision

Retain canonical tool references, name resolution, client-defined identities, dependency closure and availability checks. Providers own argument/result schemas. The installer neither mirrors nor discovers live tool schemas.

Envelope version 3 carries native JSON at `tool.input`, `tool.result` and `tool.error`, alongside canonical `tool.name` and optional native name/call/wrapper metadata. Remove the duplicate `tool.native` view. `updatedOutput` is the complete native replacement result; the runner transports it through event/effect templates without rebuilding fields. Event/outcome/effect capability checks still apply. Unknown tool names do not suppress payloads.

Remove shared input/result schemas, profile payload mappings and MCP operation descriptors. Keep profile identity definitions and event-level envelope/output mappings. Consumers that interpret/rewrite results own tested native adapters at their boundary; their policy code uses canonical identity. This explicitly permits native payload knowledge in consumer adapters, while installer runtime code stays harness-agnostic.

## Consequences

Supersedes payload-shape decisions in ADR-0017 and ADR-0018; retains their canonical identity/ownership intent. ADR-0019's synthetic/native test boundary remains. Universal capture expansion is cancelled; archived captures remain valid historical evidence. Consumer-specific live validation is scoped to supported features. Runner config version 2 and envelope version 3 require coherent reinstall/handler upgrades. Implementation is tracked in `plans/canonical-tool-identity-native-payloads-plan.md`; this decision alone does not change current runtime behavior.
