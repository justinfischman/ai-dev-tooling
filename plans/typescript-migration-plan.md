# TypeScript migration plan

Status: Complete. The strict TypeScript layout it describes is the current one ([ADR-0009](../docs/adr/0009-typescript-only-strict.md)).

1. Preserve the active bundled collection and existing user edits.
2. Convert the CLI, runtime, package checks, tests, and active capsule helper programs to strict TypeScript.
3. Compile once into dist; distribute compiled runtime and portable bundled helper JavaScript. Consumers need Node 20+, not TypeScript.
4. Remove the unused legacy archive, duplicate examples/catalog, and obsolete capsule-specific MCP installers. Keep canonical active content and historical plans.
5. Update package metadata and documentation to match the TypeScript source/build layout.
6. Run build, check, all existing behavioral tests, and packed install/connect tests using isolated temporary homes.

Completed changes:

- Runtime and CLI source now live under `src/` with strict TypeScript interfaces and validated JSON boundaries. Compilation emits `dist/src/cli.js`.
- Package checks, behavioral tests, and three retained capsule helper programs use TypeScript. Helpers compile to portable JavaScript for installed capsules.
- Removed `legacy/`, duplicate `examples/`, `INDEX.md`, former JavaScript `lib/` and `bin/`, and ten obsolete capsule-local MCP CLI/installer files. Kept all active bundled agents, skills, rules, MCP declarations, and resources.
- Updated client setup references to use the universal CLI and explicit `connect`; retained the existing native client behavior.
- Full project strict `tsc --noEmit`, `npm run build`, and `npm run check` pass; package checks validate all 124 bundled items.
- All 73 behavioral tests pass, including packed installation with `--omit=dev` and install/connect/disconnect outside the checkout. The package contains the three generated portable helper programs and excludes development source, tests, and check scripts.
- Sandbox verification used `npm_config_cache=/private/tmp/ai-dev-tooling-npm-cache npm_config_offline=true npm test` to keep npm writes within a writable cache and reuse installed dependencies. No personal universal root or client configuration was modified.

Historical plans remain as records of prior decisions; their JavaScript paths and archive preservation describe previous layouts.
