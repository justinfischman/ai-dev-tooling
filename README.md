# AI Developer Tooling

One repository for reusable coding-agent skills, workflow definitions, engineering rules, hooks, and MCP server setup. Install only what you need, for a project or across your machine.

## Install skills with the Vercel Skills CLI

From this checkout:

```sh
npx skills add . --list
npx skills add . --skill command-safe-add-import --global --agent claude-code --agent opencode --copy
npx skills add . --skill rule-solid-principles --agent codex --copy
```

The first command lists skills without installing. Omit `--global` for project installation. `--copy` avoids symlinks in repositories. The CLI handles agent-specific installation directories, listing, updates, and removal; this repository supplies standard `skills/<name>/SKILL.md` packages. See the [Skills CLI documentation](https://github.com/vercel-labs/skills).

From another project, use an absolute local source path:

```sh
npx skills add /path/to/ai-dev-tooling --skill command-code-review --agent claude-code --copy
```

Once these changes are committed and pushed, the remote equivalent is:

```sh
npx skills add justinfischman/ai-dev-tooling --skill command-safe-add-import --global --agent opencode --copy
```

`ai-dev-tooling` alone is not a GitHub repository identifier: use `owner/repo`, a Git URL, or a local path. Remote installation requires access to the repository. [INDEX.md](INDEX.md) lists the available packages.

## Install MCP configurations

Node.js 20+ is required for the repository CLI. From this checkout:

```sh
node bin/ai-dev-tooling.mjs mcp list
node bin/ai-dev-tooling.mjs mcp add playwright --agent opencode --global --dry-run
node bin/ai-dev-tooling.mjs mcp add playwright --agent opencode --global
node bin/ai-dev-tooling.mjs mcp add context7 linear --agent claude-code --project /path/to/project
node bin/ai-dev-tooling.mjs mcp add playwright --agent all --global
node bin/ai-dev-tooling.mjs mcp remove playwright --agent opencode --global
```

For the same command through npm, from this checkout:

```sh
npm exec --package=. -- ai-dev-tooling mcp list
```

The package is private and unpublished. No public `npx ai-dev-tooling` package is claimed. `--agent all` means the four supported MCP adapters below, independent of which clients are installed; select specific clients to avoid creating unused configurations.

| Client | Project configuration | Global configuration |
| --- | --- | --- |
| Claude Code (`claude-code`) | `.mcp.json` | `~/.claude.json` |
| OpenCode (`opencode`) | `opencode.json` | `$XDG_CONFIG_HOME/opencode/opencode.json` or `~/.config/opencode/opencode.json` |
| Cursor (`cursor`) | `.cursor/mcp.json` | `~/.cursor/mcp.json` |
| Gemini CLI (`gemini-cli`) | `.gemini/settings.json` | `~/.gemini/settings.json` |

The installer preserves unrelated settings and servers, detects conflicts before writing any target, backs up changed existing files, and replaces each file atomically. Identical entries are unchanged. `--force` explicitly replaces conflicting entries or removes modified entries. Malformed JSON, config symlinks, and existing OpenCode JSONC are refused rather than overwritten. Multi-client writes are validated together but do not form a transaction if an operating-system write fails. Don't run simultaneous installers against the same config.

It registers stdio server definitions; it does not start servers, install every runtime, authenticate, or verify a live MCP connection. Claude Code may request approval for project MCPs. See the client documentation for [Claude](https://code.claude.com/docs/en/mcp), [OpenCode](https://opencode.ai/docs/mcp-servers/), [Cursor](https://cursor.com/docs/mcp), and [Gemini](https://geminicli.com/docs/tools/mcp-server/).

Server prerequisites:

- `codebase-memory-mcp`: install that executable separately and make it available on PATH.
- `playwright`: Node/npm; the client starts the official `@playwright/mcp` package.
- `context7`: Node/npm; uses `@upstash/context7-mcp`. See [Context7](https://github.com/upstash/context7).
- `linear`: Node/npm; `mcp-remote` connects to [Linear's official endpoint](https://linear.app/docs/mcp) and handles its login flow.
- `github`: a running Docker installation and an exported `GITHUB_TOKEN`; uses the [official GitHub MCP image](https://github.com/github/github-mcp-server). Tokens remain environment references, translated for each client, rather than being written into configuration.

The catalog currently uses upstream floating package/image versions. Pin versions or digests in `mcp/mcp-catalog.json` if you require reproducible runtime deployments.

## How the repository works

| Asset | Canonical source | Installation behavior |
| --- | --- | --- |
| Workflow skills | `commands/*.md` | Generated `command-*` skills, installed by `npx skills` |
| Modular rule skills | `rules/modular/*.mdc` | Generated `rule-*` skills, loaded when invoked |
| Workflow support | `agents/`, `commands/` | Referenced definitions bundled into each generated workflow skill |
| Always-on rules | `rules/global/` | Must be configured through the client's instruction mechanism |
| MCP servers | `mcp/mcp-catalog.json` | Selectively registered with the repository CLI |
| Native agent definitions and hooks | `agents/`, `hooks/`, `config/` | Client-specific assets; legacy sync available |
| Local model definitions | `local-modelfiles/` | Separate model-runtime assets |

A skill is instructions plus optional supporting files. Native agent delegation, tool names, hooks, and MCP configuration are client capabilities, not features that `npx skills` installs. Generated workflow skills explain how to use bundled role definitions and how to proceed when native delegation is unavailable. Workflows requiring external MCPs, knowledge graphs, or DEVLANG schemas still require those dependencies.

Modular rules installed as skills are **on demand**. Installing `rule-*` does not inject always-on guardrails into a system prompt. For mandatory constraints, use your client's instruction file or rule mechanism.

## Authoring and bundled servers

Edit canonical commands and modular rules, then regenerate their portable packages:

```sh
npm run build
npm run check
npm test
```

The generator reads source metadata, normalizes skill names, and bundles transitively referenced command and agent definitions in `references/workflows.md`. Generated files are checked for drift; an authored skill is never overwritten. Prefixes keep generated packages separate from custom skills and existing deleted skills.

For a hand-authored skill, create `skills/<name>/SKILL.md` with YAML `name` and `description`; add `scripts/`, `templates/`, `references/`, or `server/` as needed. These files travel with the skill. Add a stdio server to `mcp/mcp-catalog.json` using `command`, `args`, optional `env`, and a description.

For a server hosted in this checkout, the repository installer replaces `{{packageRoot}}` in command/argument/environment values with the absolute checkout path. This token is an **installer convention**, not a standard supported directly by coding clients. Build a bundled TypeScript server before registering its compiled entry point. Keep the checkout at that path, and rerun registration with `--force` if it moves. Installing only a skill via `npx skills` does not register its server or make it discoverable in the MCP catalog automatically.

There is no custom MCP server implementation in this repository today; the routing and database servers in a proposed platform layout would be future packages, not existing features.

## Legacy broad sync

`./sync.sh status`, `./sync.sh sync --tool claude`, and `./sync.sh project /path/to/project` remain available for the older bulk deployment workflow. This engine has broader overwrite behavior and inconsistent client coverage: its dry run can create directories, project bootstrap replaces instruction files, Codex deployment does not translate native agent definitions, and some client MCP snapshots/settings paths are outdated. Prefer the Skills CLI and selective MCP installer for new setup.

Hooks and native agent definitions are not portable across all clients simply by copying them. Additional adapters are needed for Codex/Copilot MCP registration, native agent conversion, hook registration, and safe always-on rule merging.
