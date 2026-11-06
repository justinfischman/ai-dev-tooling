# AI developer tooling

One canonical collection of skills, rules, MCPs, bundles, commands and agents,
translated into native project configurations for Codex, Claude Code, and OpenCode.
Each definition has its own TypeScript type, YAML schema, and validated package
layout. All harness profiles share one configuration schema and preserve the same
canonical definitions. See [definition formats and bundled examples](docs/definitions.md).

Requires Node.js 20+. Git sources also require Git.

```sh
npm install
npm run build
npm run check
npm test
npm pack
npm install --global ./justinfischman-ai-dev-tooling-*.tgz
ai-dev-tooling --help
```

Inspect definitions and their contracts:

```sh
ai-dev-tooling describe skill
ai-dev-tooling describe agent
ai-dev-tooling describe harness
ai-dev-tooling list --bundled
ai-dev-tooling list --bundled
```

Install a portable evidence bundle into an artifact directory, then explicitly
connect the generated files to a project:

```sh
ai-dev-tooling install --bundled bundle:evidence-kit --harness codex --home ./artifacts --dry-run
ai-dev-tooling install --bundled bundle:evidence-kit --harness codex --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --dry-run --harness codex
ai-dev-tooling connect --home ./artifacts --target ./my-project --harness codex
ai-dev-tooling status --home ./artifacts --check-updates
ai-dev-tooling update --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --update --harness codex
ai-dev-tooling remove --all --target ./my-project --harness codex
```

The artifact workflow renders files before an explicit connection.
Connections preserve unrelated settings and reject collisions or edited managed
files. Updates track source revisions and content digests; transactions support
rollback and explicit recovery. No MCP server, package installer, or plugin code
runs during installation. Authentication and project trust remain harness concerns.

Install directly to a project or globally using the harness's scope layout:

```sh
ai-dev-tooling install --bundled skill:codebase-knowledge-graph --harness opencode --scope project
ai-dev-tooling install --bundled skill:codebase-knowledge-graph --harness opencode --scope global
ai-dev-tooling status --harness opencode --scope global
ai-dev-tooling update --harness opencode --scope global
ai-dev-tooling remove skill:codebase-knowledge-graph --harness opencode --scope global
```

Project scope defaults to the current directory. OpenCode global scope defaults to
`~/.config/opencode`, writing `skills/`, `agents/`, `commands/`, and `opencode.json`
directly beneath it. `--target <directory>` overrides the root for either scope;
for example `--scope global --target ./opencode` uses the global layout in
`./opencode`. Without `--scope`, a target uses the project layout (`.opencode/`).
Use the same destination options for status, update, remove, and recover.
`--home` remains the artifact option and cannot be combined with a direct install.

Use a collection root in place of `--bundled`, or a Git URL with optional `--ref`
and `--source-root`. Bundles (formerly plugins) are portable component compositions.
Unsupported native transformations produce explicit errors. Generic legacy source
formats and previous installer state require migration or a fresh artifact root.

Report session context growth for a harness whose profile describes its transcripts:

```sh
ai-dev-tooling usage --harness claude-code --top 5
ai-dev-tooling usage --harness claude-code --project ~/work/app --since 7d
```

An interrupted transaction is recovered with `ai-dev-tooling recover --home <directory>` (or the same
`--scope` / `--target` used to install) before planning again. All results are JSON.

## Bundled collection

`bundled/` is the shipped collection. Its counts change often, so they are not listed here; see
[bundled/README.md](bundled/README.md) for the command that prints them.

## Documentation

The index with the status of every document and the documentation rule (every change updates the
affected docs in the same change) is [docs/README.md](docs/README.md). Start with
[architecture](docs/ARCHITECTURE.md), [decision records](docs/adr/README.md) and the [changelog](CHANGELOG.md).
See also the [runtime and lifecycle guide](src/README.md), [canonical formats](docs/definitions.md),
[CLI reference](docs/cli.md) and [project requirements](project.devlang).

The [bundled field-coverage audit](docs/definition-field-coverage.md) records the
agent requirement/permission structures, invocation/UI metadata, nested schemas,
and cross-harness preservation checks for the complete collection.

Tool references use canonical identities; provider schemas remain authoritative. The installer owns no hooks: [ADR-0021](docs/adr/0021-six-kinds-bundles-no-installer-hooks.md) removes the hook kind, runner and envelope and renames `plugin` to `bundle`, while [ADR-0020](docs/adr/0020-canonical-identity-native-payloads.md) canonical tool identity stays. Hooks and plugins are gone from this build. Before upgrading from a build that had them, clean up with that old build per [the migration guide](docs/migration-hooks-removal.md). Native hooks you write yourself stay yours: the installer neither interprets nor deletes them.
