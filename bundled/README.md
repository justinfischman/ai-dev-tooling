# bundled/

The shipped canonical collection: every agent, skill, rule, MCP server, plugin, command and hook that
`--bundled` installs. It uses the same layout as any external collection root, so it is also the best
set of examples. Field-level formats are in [../docs/definitions.md](../docs/definitions.md); the authoring
summary is in [AGENTS.md](AGENTS.md) in this directory.

## Layout

```text
bundled/
  agents/<name>/AGENT.yaml
  skills/<name>/SKILL.yaml        (+ optional references/, templates/, scripts/, tests/, assets/ ...)
  rules/<name>/RULE.yaml          (+ optional references/)
  mcp/<name>/MCP.yaml
  plugins/<name>/PLUGIN.yaml
  commands/<name>/COMMAND.yaml
  hooks/<name>/HOOK.yaml          (+ optional scripts/, references/ ...)
```

Which folders and files a package may contain is defined by the kind's contract in
[../src/contracts/](../src/contracts/README.md); `ai-dev-tooling describe <kind>` prints it.

## Plugins that carry hooks

A plugin's `components` may include a `hook:<name>` entry. `plugins/evidence-kit` includes `hook:block-dotenv-reads`, currently the only bundled
plugin, so installing it also registers a fail-closed guard that denies tool calls touching dotenv secrets files (a guardrail, not a complete
enforcement boundary). Hooks stay inactive on Codex until reviewed in `/hooks`. `tests/hook-plugin.test.ts` installs the closure into a temporary
root for every bundled profile.

## Counts

Counts change often and are deliberately not written here. Print them with:

```sh
for d in agents skills rules mcp plugins commands hooks; do echo "$d $(ls bundled/$d | wc -l)"; done
```

Notes for reading the result: the `rules` count includes capsules whose names do not start with `rule-`
(for example `agent-collaboration`, `cite-evidence`, `skill-execution`); `ai-dev-tooling list --bundled`
prints every loaded definition. Tests never assert these numbers ([ADR-0011](../docs/adr/0011-golden-output-and-isolated-tests.md)).

## Authoring

```sh
ai-dev-tooling describe skill
ai-dev-tooling create ./bundled skill:my-skill --description 'What it does'
ai-dev-tooling validate --bundled
```

- Keep one canonical definition per item; declare every cross-definition dependency in the YAML `dependencies` list (plugins list `components`).
- Skills are neutral procedures and must not name catalog actors ([ADR-0008](../docs/adr/0008-skills-neutral-actors-own-delegation.md)).
- Helper programs are TypeScript (`.ts`). `npm run build` compiles each one and copies the JavaScript beside its source; those `.js` files are listed in `.gitignore` and are not committed.
- A collection must not contain `harnesses`, `harness` or `contracts` content; profiles and contracts belong to this repository only.
- `npm run check` loads this directory and fails on an invalid package.
