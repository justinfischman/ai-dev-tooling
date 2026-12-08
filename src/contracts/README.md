# src/contracts

Machine-readable YAML contracts. They drive loading, scaffolding (`create`), introspection (`describe`) and
installed-snapshot validation ([ADR-0003](../../docs/adr/0003-six-canonical-definitions.md)).

| File | Describes |
|---|---|
| `skill.yaml`, `rule.yaml`, `mcp.yaml`, `bundle.yaml`, `command.yaml`, `agent.yaml` | One definition kind each. `agent.yaml` alone sets `grantTarget: true`: the kind that receives `grants` from skills and rules (exactly one contract may set it). |
| `harness.yaml` | The single schema every file in [../harnesses/](../harnesses/README.md) must satisfy. `schemaVersion` is 1 (old layout: top-level `mcp` and `bundle`, per-entry layout detection) or 2 (`dir`, `sinks`, all six kinds under `transforms`); per-version key rules and `hooks`/`plugin` rejection (with migration guidance) are enforced by the loader, since the contract evaluator has no conditional keywords. `transforms` entries use `harnessTransform` (new and old keys, `variants`), outputs use `harnessOutput`, `append.text` may be a `harnessJoin` (`$join`). A transform variant may declare `unsupported` (a message; `common.yaml#/$defs/harnessTransform` documents it) in place of a body, which marks its `when` value as deliberately not renderable. |
| `tools.yaml` | The canonical tool catalog: tool identities and descriptions. Data, not a schema; loaded by `../lib/tool-catalog.ts`. Profiles name native tools under their `tools` block. |
| `common.yaml` | Shared `$defs` referenced by the others (for example `harnessScope`, the v1-only `embedContract`, `grants` with optional `agents` (`*`, names or `@dependents`) and `except`, which skills and rules share). |

## Shape of a kind contract

Top level keys read by `loadContract` (`src/lib/contracts.ts`): `schemaVersion: 1`, `kind`, `directory` (the package folder,
for example `skills`), `layout` (`type: directory`, `entrypoint`, `additionalEntries`, and `entries` with `path`, `type`,
`required`, optional `recursive`), `definition` (JSON Schema for the YAML entrypoint) and optional `nativeFields` (fields that profiles may map natively; used to
derive advisory notes). `layout` and `definition` are independent. The loader requires the entrypoint to be a required file entry in `layout`.

The evaluator supports the schema vocabulary these contracts use; it does not run externally supplied validation programs.
Collections cannot override contracts.

## Changing a contract

- Update the matching interface in `../definitions/` in the same change; the two are maintained by hand.
- `common.yaml`'s `id` pattern lists the kinds as a literal (YAML cannot read `KINDS`); `tests/contracts.test.ts` fails if it drifts from `KINDS` in `../types.ts`. Everything in TypeScript derives its kind list from `KINDS`.
- Run `npm run check` (loads the bundled collection) and `npm test`.
- Update [../../docs/definitions.md](../../docs/definitions.md) and the changelog. A change to what existing packages must contain is breaking: mark it so in [../../CHANGELOG.md](../../CHANGELOG.md), as `fdbcf50` did.
- `npm run build` copies the YAML files to `dist/src/contracts/`.

Tool catalog/registry data carries identity and description only; provider schemas and payload translation are outside installer contracts (ADR-0020).
