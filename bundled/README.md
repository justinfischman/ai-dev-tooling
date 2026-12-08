# bundled/

Tools are referenced only as `$tools.<id>` or `$tools.mcp.<server>.<operation>` ([ADR-0017](../docs/adr/0017-canonical-tool-references-and-shapes.md), names per client in [tool-names.md](../docs/tool-names.md)); definitions use canonical references; consumer boundary adapters may interpret native payloads (ADR-0020). `npm run check` fails on a quoted native name in bundled code.

The shipped canonical collection: every agent, skill, rule, MCP server, bundle and command that
`--bundled` installs. It uses the same layout as any external collection root, so it is also the best
set of examples. Field-level formats are in [../docs/definitions.md](../docs/definitions.md); the authoring
summary is in [AGENTS.md](AGENTS.md) in this directory.

MCP packages configure installation/transport; providers own their operation schemas.

## Layout

```text
bundled/
  agents/<name>/AGENT.yaml
  skills/<name>/SKILL.yaml        (+ optional references/, templates/, scripts/, tests/, assets/ ...)
  rules/<name>/RULE.yaml          (+ optional references/)
  mcp/<name>/MCP.yaml
  bundles/<name>/BUNDLE.yaml
  commands/<name>/COMMAND.yaml
```

Which folders and files a package may contain is defined by the kind's contract in
[../src/contracts/](../src/contracts/README.md); `ai-dev-tooling describe <kind>` prints it.

## Bundles

A bundle's `components` reference the six retained kinds, including other bundles; `hook:` and `plugin:` components are rejected with a pointer to [migration-hooks-removal.md](../docs/migration-hooks-removal.md). `bundles/evidence-kit` includes the `skill:use-evidence-kit` guide, which routes to its sibling components through ordinary dependencies and never depends on the bundle. `bundles/engineering-kit` gathers the procedures, rules, `mcp:context7` and the `workspace-tools` skill (which grants native file and shell tools) that `software-engineer` depends on. `bundles/global-defaults` is a top-level role bundle that nothing depends on: ten engineering and review agents, `engineering-kit`, `evidence-kit`, `mcp:context7` and nine always-on working rules. `bundles/global-defaults-lite` is the smaller variant for harnesses that load every MCP tool eagerly (for example OpenCode): four agents (`software-engineer`, `test-engineer`, `change-planner`, `documentation-maintainer`), the two kits, `mcp:context7` and the same rules, without the reviewer agents or the codebase-graph MCP. For OpenCode it installs 4 agents, 42 skills and one MCP server, against 13 agents, 59 skills and two MCP servers for `global-defaults`.

## Counts

Counts change often and are deliberately not written here. Print them with:

```sh
for d in agents skills rules mcp bundles commands; do echo "$d $(ls bundled/$d | wc -l)"; done
```

Notes for reading the result: the `rules` count includes capsules whose names do not start with `rule-`
(for example `agent-collaboration`, `cite-evidence`, `skill-execution`); `ai-dev-tooling list --bundled`
prints every loaded definition. Tests never assert these numbers ([ADR-0011](../docs/adr/0011-golden-output-and-isolated-tests.md)).

## Authoring

```sh
ai-dev-tooling describe skill
ai-dev-tooling create ./bundled skill:my-skill --description 'What it does'
ai-dev-tooling list --bundled
```

- Keep one canonical definition per item; declare every cross-definition dependency in the YAML `dependencies` list (bundles list `components`).
- Skills are neutral procedures and must not name catalog actors ([ADR-0008](../docs/adr/0008-skills-neutral-actors-own-delegation.md)).
- Helper programs are TypeScript (`.ts`). `npm run build` compiles each one and copies the JavaScript beside its source; those `.js` files are listed in `.gitignore` and are not committed.
- A collection must not contain `harnesses`, `harness` or `contracts` content; profiles and contracts belong to this repository only.
- `npm run check` loads this directory and fails on an invalid package.
