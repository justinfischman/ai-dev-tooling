# Canonical payload capture status — 2026-11-01

Historical evidence: further universal payload captures are cancelled by the identity/native-payload decision. See [replacement plan](../canonical-tool-identity-native-payloads-plan.md). These successful captures remain valid records; their former mapping gates are superseded.

The initial attempts below record blockers; later continuation sections contain successful payload and rewrite evidence. No canonical shape or shipped mapping was inferred from an error response.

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

## Continuation check — 2026-11-01, 21:57 UTC

- Claude Code reports version **2.1.309**. The previously reported reset, 17:10 America/Chicago, is **23:10 UTC** (standard time on this date); it had not arrived during this check. No additional paid Claude request was made before that reset.
- Retried OpenCode's isolated standalone Read/Grep capture with the default model: exit 1, `provider.quota`, HTTP 429, **zero payloads**.
- Used the read-only `opencode models --standalone` listing with isolated config/cache. It advertised free models. Retried once with explicit `--model opencode/deepseek-v4.1-flash-free`: the same quota error, exit 1, **zero payloads**. Model listing alone does not demonstrate usable provider quota.
- Both attempts used a new temporary root, a fixture containing `alpha needle`, `beta needle`, and `gamma` on separate lines, an empty MCP config and a local `execute.after` observer. The prompt requested only reading that fixture and searching it for `needle`. No personal configuration was modified.
- Asked the user for a working alternative provider/model or resumption after the Claude reset. Do not repeatedly retry the same failing provider without changed availability.

## Acceptance checklist for the next successful capture

| Surface | Evidence to save | Mapping gate |
|---|---|---|
| File read | Actual input and successful result, including any formatted/numbered text and duplicate copies; expected three-line fixture | `read.result.text` already exists in the catalog. Add profile paths only after verifying which text the model receives. |
| Content search | Pattern/path input and content-mode result for two `needle` matches, including no-match behavior | Define common required fields from observed clients; client-specific fields can be optional or remain native. |
| Delegation | Actual supported tool input/result and expected bounded delegated task output | Add catalog fields only for clients exposing a tool; retain explicit unsupported notes for other profiles. |
| MCP | Arguments, multiple text blocks, mixed non-text blocks and redundant structured/model-visible copies | Verify generic `inputRoot`/result paths and rewrite consistency before enabling `tools.mcp.io`. |
| Rewrite | Original native result, canonical replacement, resulting native payload and model-visible confirmation | A successful observer capture alone does not prove rewrite support. Preserve non-text content and verify every duplicate visible text copy. |

For each successful record, include client version, explicit provider/model when available, tool name, hook phase, sanitized before/after payloads and expected fixture output. Replace temporary paths and session identifiers; retain payload structure and value types. Do not commit auth data, personal prompts or raw client session logs.

A denied/quota request is not evidence that the observer loaded correctly. On the first successful request, verify that its payload file exists and matches the actual tool call before relying on the observer. The current temporary helpers are scratch files, not a supported capture command or a dependency of this repository.

## Configured provider continuation — 2026-11-01

The user specified **`myprovider/auto`** (correcting `myprofile/auto`). The earlier isolated-XDG quota failures describe the default provider, not the user's working provider. OpenCode is now **2.2.5**. The normal configuration declares `myprovider` and model `auto`; its local gateway answered HTTP 200 to model discovery and listed `auto`.

A run with normal provider configuration and `--model myprovider/auto` completed with exit 0 and real Read/Grep calls. Those calls failed to resolve the relative fixture path; the project observer did not load, so this is **provider availability evidence only**, not successful payload capture. A retry with absolute paths and a temporary Git root timed out after 120 seconds with only a step-start event.

An explicit `OPENCODE_CONFIG_DIR` pointing at the temporary `.opencode` directory produced the observer's setup marker, proving it loaded; that setting also hid the normal provider config (`provider.no-route`). The next combined attempt uses:

```sh
PWD="$capture_root" \
OPENCODE_CONFIG_DIR="$capture_root/.opencode" \
OPENCODE_CONFIG="$HOME/.config/opencode/opencode.jsonc" \
XDG_CACHE_HOME="$capture_root/cache" \
opencode run --standalone --format json --model myprovider/auto --auto "$fixture_prompt"
```

Here `capture_root` is a new temporary fixture project, `fixture_prompt` contains its absolute sample path, and the current directory is that project. Its local config disables inherited `context7` and `codebase-memory-mcp` servers. The capture observer writes a setup marker and `execute.after` payloads. Normal settings remain untouched. Do not isolate `XDG_CONFIG_HOME` when relying on this provider unless the provider config is explicitly supplied.


### Successful Read/Grep observer capture

The combined explicit-config attempt completed with exit 0 and **two successful `execute.after` payloads**, saved in [opencode-2.2.5-read-grep.json](opencode-2.2.5-read-grep.json). The observer setup marker confirmed the temporary project location. Paths and opaque session/message/call identifiers are sanitized; provider-internal thought tokens embedded in a call ID were removed entirely.

- Read input: `path`. Result: raw file string at `output.content`, formatted line-numbered display string at `content[0].text`, plus file/encoding/MIME metadata.
- Grep input: `path`, `pattern`. Result: structured match objects in `output[]` (including submatches), formatted display string at `content[0].text`, match count and truncation metadata.
- This evidence unblocks investigation of the Read mapping, but does not yet prove model-visible rewrite. Grep has a redundant structured array; mapping only its display text would leave original matches intact. No Grep mapping is enabled from this capture alone.
- The default-provider quota errors remain historical facts, not current blockers for `myprovider/auto`. Delegation, no-match and MCP captures are still pending.


### Model-visible Read rewrite verified

[opencode-2.2.5-read-rewrite.json](opencode-2.2.5-read-rewrite.json) records the original result, canonical raw text and rewritten native result. A temporary observer used the repository's compiled `ToolTranslator.result`/`nativeResult` with paths `output.content` and `content[*].text`, assigned the rewritten result to `event.result`, and the model's final reply was exactly `ADT_CANONICAL_REWRITE_OK`. That marker was supplied only by the observer, not in the user prompt or fixture file. Both raw and display copies changed; URI/name/encoding/MIME/truncation metadata stayed intact. Client exit was 0.

The OpenCode profile now maps `read.result.text` using those paths. A default-package CLI regression validates translation and round-trip rewrite against the sanitized capture. This verifies the translator/native event seam; the existing synthetic install-to-runner test separately covers installation and runner wiring. Grep, delegation and MCP mappings, plus the remaining clients' captures, are still open.

## Grep continuation — matched and no-match captures

`myprovider/auto` completed both bounded fixture calls with exit 0 on OpenCode 2.2.5. Sanitized `execute.after` evidence is in [opencode-2.2.5-grep-cases.json](opencode-2.2.5-grep-cases.json). Matching calls return structured `output[]` matches, formatted display text and `metadata.matches: 2`; no-match calls return `output: []`, display text `No matches found` and `metadata.matches: 0`. Both retain `metadata.truncated: false`. This proves no-match translation can use display text without inventing empty-array behavior. Rewrite acceptance is being checked separately before enabling a mapping.

### Grep translator rewrite completed

[opencode-2.2.5-grep-rewrite.json](opencode-2.2.5-grep-rewrite.json) records both cases before translation, their canonical display text, and the rewritten native result. The temporary observer used the actual compiled `ToolTranslator.result/nativeResult`, with `content[*].text` and `resultOmit: [output, metadata.matches]`. The model replied exactly with the two observer-only markers, in call order; exit 0. The original fixture and user prompt contained neither marker. Both matched and no-match results retained `metadata.truncated` and discarded the original structured match array/count.

Canonical Grep now has required input `pattern`, optional input `path`, and required result `text` (display text, including match locations or the no-match message). OpenCode maps these fields and declares cleanup of the redundant structured copies. The other mapped client keeps both sides explicitly unmapped pending its own captures; unsupported-tool profiles keep their existing notes. This is completion of the OpenCode Grep step, not all of extension phase 5.

Two native CLI regressions replay the sanitized matched/no-match evidence. Synthetic tests cover generic omission behavior and installed/copied-runner propagation, including MCP policy data, without client payload fixtures. No real client configuration or MCP service was changed or launched.

## Delegation capture and rewrite verified

OpenCode 2.2.5 with `myprovider/auto` completed a single bounded `subagent` call whose delegated agent returned `ADT_DELEGATION_FIXTURE_OK` without tools or file access. [Captured payload](opencode-2.2.5-delegation.json) records string inputs `prompt`, `description` and `agent`; results include raw `output.output`, a formatted `content[*].text` copy, and session/status metadata.

A second isolated run used the actual compiled `ToolTranslator.result/nativeResult` to replace both text copies with an observer-only marker. The model replied exactly `ADT_DELEGATION_REWRITTEN_OK`, exit 0. [Rewrite evidence](opencode-2.2.5-delegation-rewrite.json) retains sanitized before/canonical/after values; session/status metadata survived. Neither the delegated prompt nor its response contained that rewrite marker. No personal configuration changed and inherited MCP servers remained disabled.

This validates the successful delegation text shape and rewrite seam. Catalog/profile implementation and native CLI regression remain the next checkpoint; failure/resumption variants are not covered by these successful calls. MCP captures and other clients remain pending.

Delegation mapping is now enabled with canonical required `prompt`, optional `agent`/`description`, and response `text`. A native CLI regression validates the captured input, translation, no-op decision, complete rewrite and round trip. Other clients remain explicitly unmapped; MCP capture is next.
