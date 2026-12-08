# scripts

Build-time programs, written in TypeScript like the rest of the repository ([ADR-0009](../docs/adr/0009-typescript-only-strict.md)).
They are compiled by `tsc` to `dist/scripts/` and run by the npm scripts in `package.json`; there is no separate runner.

| Script | Run by | Does |
|---|---|---|
| `build-assets.ts` | `npm run build` (after `tsc`) | Removes emitted `.js`, `.d.ts` and map files in `dist/src`, `dist/tests` and `dist/scripts` whose `.ts` source no longer exists; copies `src/harnesses/*.yaml` and `src/contracts/*.yaml` into `dist/src/`; copies each compiled TypeScript helper under `bundled/` next to its source as executable JavaScript; marks `dist/src/cli.js` executable; copies `src/README.md` to `dist/src/`. |
| `check-package.ts` | `npm run check` (after `tsc --noEmit`) | Verifies `package.json` is publishable with exactly one `bin` entry `ai-dev-tooling` -> `dist/src/cli.js`, loads the whole bundled collection, requires the `claude-code`, `codex` and `opencode` profiles, and loads every profile. Fails when a profile leaves a catalog tool unmapped and un-noted, or when a bundled definition uses a tool neither the catalog nor a profile defines. Accepts `--profile <file>` or `--harness <name>` (default: all bundled profiles), then installs a small skill/MCP fixture into a temporary artifact root, checks idempotence and removes it. Never launches a service or connects settings. Prints the number of definitions and checked profiles. |
| (in `check-package.ts`) | `npm run check` | Also renders every bundled item per profile, prints each tool-bound field's size, and fails when an item with tools renders it empty. |
| `profile-check-runner.ts`, `profile-checks/*.ts` | Default `npm run check` | Preserves recorded native-profile regressions and native source-neutrality assertions as CLI validation with temporary-root cleanup. Explicit named/file profile checks run generic validation without the known-profile fixture matrix. |
| `profile-install-check.ts` | `check-package.ts` | Isolated install/idempotence/remove lifecycle for a supplied loaded profile. Generic behavior is tested with `fakeHarness`; real profiles run only from the script. |
| `generate-tools.ts` | `npm run generate:tools`; `--check` from `npm run check` | Writes `src/definitions/tools-catalog.ts` (the typed `TOOL_IDS`, `Tools`, `mcpTool` identity references) from `src/contracts/tools.yaml`. `--check` fails when the committed file is stale. |
| `generate-tool-names.ts` | `npm run generate:tool-names`; `--check` from `npm run check` | Writes `docs/tool-names.md` (native identity names and availability of every catalog tool per client) from `src/harnesses/*.yaml`. `--check` fails when the committed page is stale. |

`check-package.ts` does not check documentation. A documentation check is proposed in
[../plans/docs-overhaul-survey.md](../plans/docs-overhaul-survey.md) (section 5) and is not implemented.

Changing either script changes how the package is built or validated: update this table and the build section of
[../docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) in the same change.
