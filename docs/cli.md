# CLI lifecycle

The executable is `ai-dev-tooling`, built from strict TypeScript. Requires Node.js
20+; Git URL sources also require Git. See [definition contracts](definitions.md)
for the six package layouts and [the runtime guide](../src/README.md) for ownership,
updates, recovery, and native transformation limits.

```sh
ai-dev-tooling describe skill
ai-dev-tooling describe bundle
ai-dev-tooling describe harness
ai-dev-tooling create ./collection skill:inspect --description 'Inspect changes'
ai-dev-tooling list ./collection
ai-dev-tooling list --bundled
ai-dev-tooling harnesses
ai-dev-tooling tools --harness codex shell          # native names and availability of catalog identities (all when none given)
ai-dev-tooling tools --harness codex --reverse Bash  # the canonical id for a native name (null when opaque)
ai-dev-tooling tools --profile ./my-client.yaml --check  # validate a profile file written outside the package (same checks as --harness); a schemaVersion 2 profile file supports only --check (describing tools or --reverse fails). `--check` also reads the profile's coverage (see [harness-transforms](harness-transforms.md#rules-in-the-new-entry-layout)): a coverage value with no variant under an abstract base fails the check (`Profile coverage of <name>:`); values a concrete base serves by default are listed in an `info` array of the result, which is omitted when empty
# --check lists `schemaVersion 1 is deprecated ...` first under `info` for a schemaVersion 1 profile (stdout JSON, exit 0).
# --profile --check also reports `<file>: <field path>: <problem>; <fix>` for unknown sinks, bindings and path variables and for a missing kind entry (docs/harness-transforms.md, Profile validation); shadowed variants and fields no output can carry go under `info`
# tools --check fails on a coverage value an abstract base leaves unhandled; values a variant declares `unsupported` and values a concrete base serves by default are listed under `info`

The same data for every client is in the generated [tool-names.md](tool-names.md).
ai-dev-tooling install --bundled bundle:evidence-kit --harness codex --home ./artifacts --dry-run
ai-dev-tooling install --bundled bundle:evidence-kit --harness codex --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./project --dry-run --harness codex
ai-dev-tooling connect --home ./artifacts --target ./project --harness codex
ai-dev-tooling status --home ./artifacts --check-updates
ai-dev-tooling update --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./project --update --harness codex
ai-dev-tooling remove --all --target ./project --harness codex
ai-dev-tooling remove --all --home ./artifacts
ai-dev-tooling usage --harness claude-code --top 5
ai-dev-tooling usage --harness claude-code --project ~/work/app --since 7d
```

`describe <kind>` returns the actual layout object and YAML document schema.
`describe harness` returns the common schema used by all harness profiles.
`create` accepts optional `--version`, `--body-file`, and repeated `--dependency`;
bundles require at least one component supplied through `--dependency`. A body file
is not valid for MCP/bundle manifests. Optional resource directories are added by
the author as needed; existing packages are never overwritten.

Use a local source root, `--bundled`, or a Git URL with `--source-root` and `--ref`.
Selections accept typed IDs and quoted typed wildcards; `--all` selects every
available definition. Dependencies are always included. Installation creates a
managed artifact directory; `connect` explicitly applies it to a project. Several
harnesses can share one install root; each keeps its own state
(`.ai-dev-tooling/state/<harness>.yaml`). Default homes are
`~/.local/share/ai-dev-tooling/<harness>`. There is no default harness: `--harness <name>` is required
whenever a harness applies (install, usage, connect, and any command without `--home`); run `harnesses`
to list the available profiles. `status`, `update`, `remove` and `connect` infer the harness when
exactly one state exists in the `--home` directory; with `--target` or `--scope` pass `--harness`. `status`
with several states lists them all (`installations`). `--home` is rejected by `harnesses`, `describe`,
`create`, `list` and `usage`.

`plan`, `validate` and `disconnect` were removed in 0.3.0; use `install --dry-run`, `list` and `remove --all`.

`status` reads local provenance and drift; `drift` lists the drifted paths and `driftReasons` says why
(for an instruction file: markers not found, section edited or missing); `--check-updates` also reads upstream
sources. `update` compares content hashes, refreshes roots, and prunes orphan
dependencies. `install --update` accepts changed same-source records; `--replace`
explicitly accepts changed provenance. Existing connected snapshots require
`connect --update` to refresh. `recover --home <directory>` recovers an interrupted
transaction before a fresh plan.

`usage` reads the session transcripts a harness profile describes (see
[harness transforms](harness-transforms.md)) and reports, per session and per source, the
number of model calls, the first and last context size, total context tokens sent
(with the cached portion), output tokens, the share of tokens that is the first call's
fixed prefix re-sent on every call (`baselineShare`), and the three largest context jumps.
`--target` overrides the root searched and `--top` limits the sessions listed (default 10).
`--since <time>` keeps sessions whose last record is not before the time: an ISO 8601 date or
date-time (`2026-11-01`, `2026-11-01T09:30:00Z`; no zone means UTC) or a relative age
`<n>s|m|h|d|w` (`90m`, `7d`). `--project <dir>` keeps sessions recorded for exactly that
directory. Each session also reports `project`, `firstAt` and `lastAt` (ISO UTC, or `null`),
and the report echoes `filters`. A session whose profile or transcript lacks the timestamp or
project is never excluded by that filter. Invalid values fail with a non-zero exit.
It is read-only and fails for a harness whose profile has no `usage` section.

Structured results are JSON (`--json` is accepted). Exit 0 means success, exit 1
an invalid request or runtime error, and exit 2 reported mutation conflicts.
`install --dry-run` produces no destination writes. No services, native plugin
code, native hooks, or package dependencies are launched during definition installation.

Profile authors can run `npm run check:profiles -- --profile /absolute/path/profile.yaml` after building, or `--harness <name>`, for package coverage plus an isolated install/idempotence/remove check. With no selector, all bundled profiles are checked. `tools --profile <file> --check` remains the lighter tool-mapping check. These checks never launch MCP services or connect personal client settings.

The installer neither installs, interprets nor deletes native hooks. Hooks you write in a client's own settings stay yours; old `plugin:` ids, `PLUGIN.yaml` packages, `hook:` selectors and legacy installation state are rejected before any write with a pointer to [migration-hooks-removal.md](migration-hooks-removal.md).

## Registering extensions

`--register-profile <file>`, `--register-preset <file>` and `--register-kind <file>` (repeatable; accepted by tools, install, status, update, remove, connect, recover and usage) register a profile, preset or kind contract by the id in the file (`name`, or `kind` for a kind contract). `extends:` and `import:` resolve only registered ids; package profiles and presets register automatically, a profile registers the `presets/` folder next to it, and `tools --profile <file>` registers that file. An unknown id fails with an error naming the id and the flag to use.
