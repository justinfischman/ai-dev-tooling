# Canonical payload capture status — 2026-11-01

These attempts are evidence of blockers, not payload captures. No canonical shape or shipped mapping was inferred from an error response.

| Client | Isolated attempt | Outcome |
|---|---|---|
| Claude Code | Temporary fixture file, Read/Grep-only tool allowlist, temporary PostToolUse capture hook, personal setting sources disabled, MCP config empty | Client returned the session usage limit before any tool call; reported reset at 17:10 America/Chicago. Zero payloads. |
| OpenCode 2.1.0 | Temporary fixture file and local execute.after observer, private standalone process, isolated config/cache, empty MCP config | Default provider returned `provider.quota` / HTTP 429 (free usage limit). Zero payloads. |

The user confirmed Claude Code and OpenCode are the available authenticated clients. Read-only authentication checks returned no integrations to the isolated CLI processes; no credential export/import or personal settings changes were performed. The OpenCode private process was allowed after the filesystem/network sandbox prevented a local listen; the failed managed-service attempt did not change the user's service configuration.

## Resume requirements

- Once usage is available, capture read results, content search input/results and delegation input/results in each client that exposes those tools. Record client version, native tool name, before/after payloads and the fixture's expected result.
- Capture MCP argument objects, multiple text blocks, mixed non-text content and any redundant structured/model-visible copies before enabling a profile's generic MCP mapping. Do not start MCP services as a side effect of installation.
- Retain only sanitized fixture payloads under `plans/results/`; do not use captured client payloads as unit-test fixtures. Tests must exercise the mapping algorithm with synthetic data.
- Add fields to the canonical catalog only after the captures justify their types. Map every required field, keep unsupported sides explicitly opaque, regenerate catalog/docs and run build/check/test.
- Only then unblock the dependent native-shape removal in `agent-tool-caching`. Its implementation remains a separate repository change.
