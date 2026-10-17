# AI developer tooling

One canonical collection of skills, rules, MCPs, plugins, commands, and agents,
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
npm install --global ./justinfischman-ai-dev-tooling-0.2.0.tgz
ai-dev-tooling --help
```

Inspect definitions and their contracts:

```sh
ai-dev-tooling describe skill
ai-dev-tooling describe agent
ai-dev-tooling describe harness
ai-dev-tooling validate --bundled
ai-dev-tooling list --bundled
```

Install a portable evidence bundle into an artifact directory, then explicitly
connect the generated files to a project:

```sh
ai-dev-tooling plan --bundled plugin:evidence-kit --harness codex --home ./artifacts
ai-dev-tooling install --bundled plugin:evidence-kit --harness codex --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --dry-run
ai-dev-tooling connect --home ./artifacts --target ./my-project
ai-dev-tooling status --home ./artifacts --check-updates
ai-dev-tooling update --home ./artifacts
ai-dev-tooling connect --home ./artifacts --target ./my-project --update
ai-dev-tooling disconnect --target ./my-project
```

Installation renders artifacts without changing personal harness configuration.
Connections preserve unrelated settings and reject collisions or edited managed
files. Updates track source revisions and content digests; transactions support
rollback and explicit recovery. No MCP server, package installer, or plugin code
runs during installation. Authentication and project trust remain harness concerns.

Use a collection root in place of `--bundled`, or a Git URL with optional `--ref`
and `--source-root`. Plugins currently represent portable component bundles.
Unsupported native transformations produce explicit errors. Generic legacy source
formats and previous installer state require migration or a fresh artifact root.

See the [runtime and lifecycle guide](src/README.md),
[canonical formats](docs/definitions.md), and [project requirements](project.devlang).

The [bundled field-coverage audit](docs/definition-field-coverage.md) records the
agent requirement/permission structures, invocation/UI metadata, nested schemas,
and cross-harness preservation checks for the complete collection.
