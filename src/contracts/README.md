# src/contracts

Machine-readable YAML contracts. They drive loading, scaffolding (`create`), introspection (`describe`) and
installed-snapshot validation ([ADR-0003](../../docs/adr/0003-six-canonical-definitions.md)).

| File | Describes |
|---|---|
| `skill.yaml`, `rule.yaml`, `mcp.yaml`, `plugin.yaml`, `command.yaml`, `agent.yaml`, `hook.yaml` | One definition kind each. |
| `harness.yaml` | The single schema every file in [../harnesses/](../harnesses/README.md) must satisfy, including the required `hooks` block. Mode-dependent rules (`config`/`file`/`none`) and canonical event and effect names are checked by `../lib/harness-hooks.ts`, not by this schema. |
| `tools.yaml` | The canonical tool catalog: tool ids, descriptions and deprecated aliases. Data, not a schema; loaded by `../lib/tool-catalog.ts`. Profiles name native tools under their `tools` block. |
| `common.yaml` | Shared `$defs` referenced by the others (for example `harnessScope`, `embedContract`). |

## Shape of a kind contract

Top level keys read by `loadContract` (`src/lib/contracts.ts`): `schemaVersion: 1`, `kind`, `directory` (the package folder,
for example `skills`), `layout` (`type: directory`, `entrypoint`, `additionalEntries`, and `entries` with `path`, `type`,
`required`, optional `recursive`), `definition` (JSON Schema for the YAML entrypoint) and optional `nativeFields` (fields that profiles may map natively; used to
derive advisory notes). `layout` and `definition` are independent. The loader requires the entrypoint to be a required file entry in `layout`.

The evaluator supports the schema vocabulary these contracts use; it does not run externally supplied validation programs.
Collections cannot override contracts.

## Changing a contract

- Update the matching interface in `../definitions/` in the same change; the two are maintained by hand.
- `common.yaml`'s `id` pattern lists the kinds as a literal (YAML cannot read `KINDS`); `tests/hook-rules.test.ts` fails if it drifts from `KINDS` in `../types.ts`. Everything in TypeScript derives its kind list from `KINDS`.
- Run `npm run check` (loads the bundled collection) and `npm test`.
- Update [../../docs/definitions.md](../../docs/definitions.md) and the changelog. A change to what existing packages must contain is breaking: mark it so in [../../CHANGELOG.md](../../CHANGELOG.md), as `fdbcf50` did.
- `npm run build` copies the YAML files to `dist/src/contracts/`.

`common.yaml` also defines `toolResultOmit`: native object paths discarded after result rewriting. `harness.yaml` exposes it for catalog, client-defined and generic MCP io mappings; loaders reject unsafe/overlapping paths. `tools.yaml` declares Grep pattern/path/text fields, with client evidence kept in `plans/results/`.

Delegation has required task `prompt`, optional `agent`/`description` strings and required response `text`, justified by recorded live payloads; profile mappings remain gated on each client’s evidence.
