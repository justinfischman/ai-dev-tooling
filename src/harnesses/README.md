# src/harnesses

Profiles declare canonical tool identities using native names/contexts and optional client-owned `tools.defined` identities. Event input/output paths transport native values; providers own payload schemas. Validate profiles with `tools --harness <name> --check` or `tools --profile <file> --check`.

One YAML profile per supported harness: `claude-code.yaml`, `codex.yaml`, `opencode.yaml`. A profile is
the only place that may contain harness-specific knowledge ([ADR-0002](../../docs/adr/0002-harness-agnostic-core.md)).
All profiles are validated against one schema, [../contracts/harness.yaml](../contracts/harness.yaml) (`ai-dev-tooling describe harness`).

## What a profile declares

- `name`, `schemaVersion`, `canonicalPath` (where the byte-identical canonical YAML copy goes).
- `scopes.project` and `scopes.global`: `root` and `pathMappings` used by `--scope` and `--target`.
- `transforms` (`schemaVersion: 1`: `transforms.<agent|skill|rule|command>`; `schemaVersion: 2` lists all six kinds, see Layouts): output `path`, optional `encoding` (inferred from the path extension when omitted), `fields` (the native field mapping), `defaults`, `resourcePath`, `resourceMappings`, `aggregate`, `embedContract`, `onDemandPath`, `companions`, `supportedActivations`. These per-entry keys are the deprecated v1 spelling.
- Layouts (`schemaVersion` 1 or 2; decision record in [ADR-0023](../../docs/adr/0023-generic-render-transforms.md); `schemaVersion: 1` is deprecated). Every profile loads into one internal model (`src/models/transform-model.ts`, `parseProfileModel` in `src/lib/profile-loader.ts`). Version 1 is the layout above; its entries are lowered by `src/lib/legacy-profile-adapter.ts` (the only place that knows the old key names), and a v1 file may already write single entries in the new layout (an entry is old unless it has a new-only key: `outputs variants sink resources bindings content contract index note append`; mixing both in one entry is an error). Version 2 puts all six kinds under `transforms`:
  - Top level: `dir` (used as `{dir}`, substituted while loading; unrelated to `scopes.<scope>.root`), `sinks` (named sinks: flat output keys plus `sink: file|aggregate|merge`), `transforms`; `extends` and `import` merge a parent profile and presets (see [harness-transforms.md](../../docs/harness-transforms.md)). `dir`, `sinks`, `extends`, `import` are valid only in v2, and a v2 file has no top-level `mcp:` or `bundle:` and no old-only keys (errors name the replacement).
  - An entry is a base plus optional ordered `variants` (`<name>: {when, ...overrides}`, first match wins, names must not look like integers). Entry keys: `variants`, `resources {path, mappings}`, `bindings {NAME: {provider}}` (providers are registered in `src/lib/binding-providers.ts`, for example `effectiveTools`), `note` (`{id}` allowed), `outputs`, or the single-output shorthand (output keys written on the entry). A variant's shorthand merges field by field into the base's single output; explicit `outputs` replace the base's.
  - Output keys: `path`, `sink` (a kind or a `sinks:` name), `encoding`, `content` (`body` default, `definition`, `none`), `fields`, `defaults`, `append` (`[{when?, text}]`; `text` is a string or `{ $join: <array ref>, with: ", ", prefix: "..." }`), `contract` (`omit` default, `embed`), `entrypoint` (false), `related` (defaults to `entrypoint`), `index`, `heading`, and the flat merge options `format section key alternatePaths previousSections actions`.
  - An entry with no `path` and no `fields` of its own is abstract: an item no variant handles is an error. A concrete base serves as the default.
  - Template variables: `{name}`, `{dir}` in paths; `{id}`, `{kind}` also in notes, headings and keys; `$join` is a generic directive (see the harness-transforms doc). `when` is a boolean expression, now also accepting `$ref == 'literal'` and `!= 'literal'`.
  - `tests/fixtures/profiles/synthetic-v2.yaml` is the invented v2 profile. The renderer reads the profile model only, so v1, v2 and mixed files load through `loadHarness` and `loadHarnessFile`.
- `tools` (required): the native names of the canonical tools (`operations` keyed by canonical id, with optional named `contexts` or a `note` when the client has no equivalent; `mcp.native` template and `mcp.overrides`). Agent permission or allowlist templates read it as `native.<context>`; they do not repeat name tables. Details in [../../docs/harness-transforms.md](../../docs/harness-transforms.md#tools-block).
- v1 only: top-level `bundle` (`resourcePath`) and `mcp` (output file, format, section, transports, `actions`, `alternatePaths`).
- Optional `usage`: transcript globs and JSON field paths for the `usage` command, plus an optional `session` block (timestamp and project paths) for its time and project filters. Present in `claude-code.yaml` and `codex.yaml` only.

Values use the directive syntax: [../../docs/harness-transforms.md](../../docs/harness-transforms.md)
and [ADR-0005](../../docs/adr/0005-declarative-profile-language.md). Fields a contract marks as natively mappable that a profile never references are reported as advisory notes automatically.

## Adding or changing a profile

1. Write or edit `<name>.yaml`; the name must be a valid slug and the file the only change needed (no TypeScript).
2. `npm run check` loads every profile and runs isolated lifecycle/native regression checks. `npm test` exercises generic rendering with an invented profile and one synthetic golden.
3. Add recorded native evidence to CLI checks for intended profile changes. A new real profile does not get a unit-test golden; intended synthetic golden changes require user review ([../../tests/README.md](../../tests/README.md)).
4. Record the client format you targeted in [../../docs/client-compatibility.md](../../docs/client-compatibility.md) or [../../docs/harness-audit.md](../../docs/harness-audit.md).

`npm run build` copies these files to `dist/src/harnesses/`. CLI installation uses package profiles by default; validation also accepts external profile files, and programmatic callers can supply a `ProfileProvider`.
