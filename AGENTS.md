# Repository authoring guide

## Purpose

One universal installer that renders agents, skills, rules, MCPs, plugins and commands to any harness. Runtime code is in `src/lib/`, `src/cli.ts` dispatches commands, and `bundled/` holds the shipped collection.

## Hard rules

- **Harness-agnostic.** No harness names or harness-specific logic in `src/`. Harness knowledge (paths, frontmatter keys, transcript fields) lives only in `src/harnesses/*.yaml`. New behavior is a canonical typed field that profiles map or ignore, or a generic profile field. `tests/harness-agnostic.test.ts` enforces this.
- **One canonical definition per item.** Each kind has a package directory with its YAML entrypoint (`AGENT.yaml`, `SKILL.yaml`, `RULE.yaml`, `MCP.yaml`, `PLUGIN.yaml`, `COMMAND.yaml`, `HOOK.yaml`), typed in `src/definitions/` and specified by `src/contracts/`. Native Markdown, JSON and TOML are generated outputs, never parallel definitions. Do not duplicate canonical MCP records in skill resources.
- **Dependencies are typed.** Installing a selection installs its full transitive closure. Plugins reference components. Agents and hooks refer to tools only as `$tools.<id>` or `$tools.mcp.<server>.<operation>`, never by native name.
- **Skills and actors.** Skills describe procedures, neutral about who runs them. Do not bind bundled skills to catalog actor IDs. Reusable knowledge goes in skill references and constraints in rule capsules.
- **Strict TypeScript.** No `any`, no `@ts-ignore`, no untyped JavaScript implementations. Fix code rather than weakening a contract.
- **Tests** cover generic code and contracts with the fake profile `tests/fixtures/profiles/synthetic.yaml` or inline data, never a real harness profile; validating a real profile is a CLI check (`tools --harness <name> --check`, `npm run check`). Tests use temporary roots, never `~/.agents`. Never publish, run MCP services, or change client configuration during installation.

## Documentation must stay current

Every change updates the affected docs in the same change: `docs/`, `CHANGELOG.md`, `docs/ARCHITECTURE.md` and the directory READMEs. Check the docs against the code before finishing, and report any stale doc you do not fix. Docs must never fall behind the implementation.

## Before finishing

Run `npm run build`, `npm run check` and `npm test`. See `docs/definitions.md` for the canonical format.
