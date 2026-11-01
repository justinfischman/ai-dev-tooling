# src/harnesses

Profiles are the only place native tool names and native payload paths exist: `tools.operations` (names), `tools.mcp.native` (MCP template) and `tools.io` (canonical field to native path, `unmapped` for a side the client does not expose), `tools.mcp.io` (one canonical-field mapping for every MCP tool; the shapes come from MCP definitions) and `tools.defined` (tools only this client provides, with their own fields and paths; an id other than a catalog id, and the same id in two profiles must be identical). Validate one with `ai-dev-tooling tools --harness <name> --check`; the result for all profiles is [../../docs/tool-names.md](../../docs/tool-names.md).

One YAML profile per supported harness: `claude-code.yaml`, `codex.yaml`, `opencode.yaml`. A profile is
the only place that may contain harness-specific knowledge ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)).
All profiles are validated against one schema, [../contracts/harness.yaml](../contracts/harness.yaml) (`ai-dev-tooling describe harness`).

## What a profile declares

- `name`, `schemaVersion`, `canonicalPath` (where the byte-identical canonical YAML copy goes).
- `scopes.project` and `scopes.global`: `root` and `pathMappings` used by `--scope` and `--target`.
- `transforms.<agent|skill|rule|command>`: output `path`, optional `encoding` (inferred from the path extension when omitted), `fields` (the native field mapping), `defaults`, `resourcePath`, `resourceMappings`, `aggregate`, `embedContract`, `onDemandPath`, `companions`, `supportedActivations`.
- `tools` (required): the native names of the canonical tools (`operations` keyed by canonical id, with optional named `contexts` or a `note` when the client has no equivalent; `mcp.native` template and `mcp.overrides`). Hook selectors and agent permission or allowlist templates read it as `native.<context>`; they do not repeat name tables. Details in [../../docs/harness-transforms.md](../../docs/harness-transforms.md#tools-block).
- `hooks` (required): `mode` (`config`, `file` or `none`), `resourcePath`, `events` (native name, honoured effects, selector mapping, optional `outcomes` / `effectOutcomes` (tool.after only), optional `denyPrecedence`, the runner's `input`/`output` mapping data), and the `config` (optionally with `otherSources`, other native files the client also loads hooks from) or `file` target; the profiles declare every event of the catalog they support. Details in [../../docs/harness-transforms.md](../../docs/harness-transforms.md).
- `plugin` (bundle mode and resource path) and `mcp` (output file, format, section, transports, `actions`, `alternatePaths`).
- Optional `usage`: transcript globs and JSON field paths for the `usage` command. Present in `claude-code.yaml` and `codex.yaml` only.

Values use the directive syntax: [../../docs/harness-transforms.md](../../docs/harness-transforms.md)
and [ADR-0005](../../docs/adr/0005-declarative-profile-language.md). Fields a contract marks as natively mappable that a profile never references are reported as advisory notes automatically.

## Adding or changing a profile

1. Write or edit `<name>.yaml`; the name must be a valid slug and the file the only change needed (no TypeScript).
2. `npm run check` loads every profile and runs isolated lifecycle/native regression checks. `npm test` exercises generic rendering with an invented profile and one synthetic golden.
3. Add recorded native evidence to CLI checks for intended profile changes. A new real profile does not get a unit-test golden; intended synthetic golden changes require user review ([../../tests/README.md](../../tests/README.md)).
4. Record the client format you targeted in [../../docs/client-compatibility.md](../../docs/client-compatibility.md) or [../../docs/harness-audit.md](../../docs/harness-audit.md).

`npm run build` copies these files to `dist/src/harnesses/`. CLI installation uses package profiles by default; validation also accepts external profile files, and programmatic callers can supply a `ProfileProvider`.

OpenCode 2.2.5 delegation mapping is backed by successful capture/rewrite evidence and a native CLI regression. Other delegation mappings remain opaque until captured.
