# AI Developer Tooling

One repository for reusable coding-agent skills, workflow definitions, engineering rules, and MCP server setup. Install only what you need, for a project or across your machine.

## Install skills with the Vercel Skills CLI

From this checkout:

```sh
npx skills add . --list
npx skills add . --skill safe-add-import --global --agent claude-code --agent opencode --copy
npx skills add . --skill rule-solid-principles --agent codex --copy
```

The first command lists skills without installing. Omit `--global` for project installation. `--copy` avoids symlinks in repositories. The CLI handles agent-specific installation directories, listing, updates, and removal; this repository supplies standard `skills/<name>/SKILL.md` packages. See the [Skills CLI documentation](https://github.com/vercel-labs/skills).

From another project, use an absolute local source path:

```sh
npx skills add /path/to/ai-dev-tooling --skill code-review --agent claude-code --copy
```

Once these changes are committed and pushed, the remote equivalent is:

```sh
npx skills add justinfischman/ai-dev-tooling --skill safe-add-import --global --agent opencode --copy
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

The catalog currently uses upstream floating package/image versions. Pin versions or digests in `mcp-servers/mcp-catalog.json` if you require reproducible runtime deployments.

## How the repository works

Every installable capability has a purpose-named `skills/<name>/SKILL.md` entrypoint with YAML `name` and `description`. Workflow skills use purpose names such as `code-review` and `safe-add-import`; rules retain their `rule-*` names. Bundled `references/`, `templates/`, and scripts travel with the capsule. Edit these capsules directly; they are the canonical installation artifacts.

Rules installed as skills apply when invoked. For mandatory always-on constraints, configure your client's instruction mechanism. Native delegation, hooks, models, and MCP connections are client capabilities. Bundled role definitions do not create native agent APIs. DEVLANG workflows require the external schema/toolchain when specified, and graph workflows require a configured graph server. User-home paths in those workflows identify external client configuration or task inputs; they are not automatically installed resources.

MCP capabilities are also installable through Skills:

```sh
npx skills add . --skill browser-automation --agent codex --copy
npx skills add . --skill github-operations --agent claude-code --copy
npx skills add . --skill library-documentation --agent opencode --copy
npx skills add . --skill linear-issue-tracking --agent cursor --copy
npx skills add . --skill codebase-knowledge-graph --agent claude-code --copy
```

Each MCP capsule includes its own declaration; the original five setup capsules also bundle an installer. Follow its `SKILL.md` to register it for a supported client without retaining this repository checkout. Skills CLI copies files; it does **not** automatically register `mcp.json`, install runtimes, or authenticate. The bundled setup runs when requested or authorized. Consequently MCP integrations cannot promise zero setup across every client. Text workflows and rules need no repository-relative post-install setup.

## Authoring and validation

Create or edit `skills/<purpose>/SKILL.md` with matching folder/name metadata and a concise description stating when to use it. Reference supporting files relative to the file containing the link. Resolve executable script paths against the installed skill directory, not the project working directory. Keep all local support inside the capsule; document genuine external dependencies explicitly.

```sh
npm run build
npm run check
npm run validate
npm test
```

Build validates every capsule and refreshes `INDEX.md` and `.skills/manifest.json`. Check/validate perform the same validation without writing. The manifest is an internal catalog, **not a requirement or registration format for Skills CLI**. Validation checks local Markdown resource links outside fenced examples and rejects missing targets, links escaping the capsule, symlinks, invalid names, duplicate required metadata fields, and excessive descriptions. It does not interpret example code or validate every prose path; actual Skills CLI discovery and installation provide the compatibility check. Tests cover configuration preservation, conflict safety, malformed inputs, and installation from isolated capsule copies.

The root CLI reads `mcp-servers/mcp-catalog.json`. Its `{{packageRoot}}` token expands to the absolute checkout location; it is an installer convention, not client syntax. For checkout-hosted server code, build first and re-register if the checkout moves. The existing MCPs use upstream executable/package/image dependencies rather than custom server implementations.

## Optional local models

`local-modelfiles/` contains standalone Ollama profiles for code explanation, debugging, writing, and other focused tasks. These are independent model definitions, not Skills CLI packages. Use them only with an Ollama runtime and the base model named in each `FROM` directive; tool access depends on your own client integration.

The previous bulk sync engine, client hook/settings snapshots, and migration compiler have been removed. Use Skills CLI for capsules and the selective MCP installer for server registration. Configure always-on instructions and native hooks through your client's supported settings.

## Replace legacy global installations

Run the cleanup from this checkout before selecting fresh skills. The preview identifies repository copies in global agent skills, commands, agents, rules and hooks, and selectively removes repository registrations from client configuration. It preserves bundled/third-party skills, authentication, history, plugins, unrelated settings and unmatched custom files. Capsules containing additional resources are preserved for review. No home directories have been changed as part of preparing this script.

```sh
node scripts/cleanup-agent-installations.mjs --dry-run
node scripts/cleanup-agent-installations.mjs --apply
npx skills add . --list
npx skills add . --global --agent claude-code --agent codex --copy
```

The last command opens interactive selection; specify `--skill <name>` to select a capability directly. Use the absolute checkout path instead of `.` when running elsewhere, or `justinfischman/ai-dev-tooling` after pushing changes. Only install the capabilities you want. MCP registration and always-on instructions remain separate client features; installing a skill delivers its playbook and bundled resources.

Cleanup creates a private timestamped `~/ai-dev-tooling-backup-*` directory before changing anything. It backs up original files/configuration and symlinks without following their targets, validates the copies, then applies the cleanup. It refuses symlink parents and reports unmatched assets for review. To undo, use the backup path printed by the script:

```sh
node scripts/cleanup-agent-installations.mjs --restore "$HOME/ai-dev-tooling-backup-TIMESTAMP"
```

Restore refuses to overwrite anything changed since cleanup. Already-restored originals are skipped, so interrupted cleanup/restoration can be recovered. Keep backups private: they can contain original client configuration. Close other coding-agent sessions before applying cleanup to avoid concurrent configuration edits. The script changes global installations only; project-local tooling stays under each project's control.

## Shared skill dependencies

Each capability has one canonical `skills/<name>/` directory. Workflows invoke those skills instead of carrying copies of their agent or workflow definitions. Direct dependencies are listed in the skill's YAML `dependencies` and in `.skills/manifest.json`; an empty array means no other skill is required. Follow dependencies recursively when selecting a workflow.

These dependency declarations are repository metadata. `npx skills` does not install them automatically. Select the workflow and its needed dependencies explicitly, or install all skills. For example, the complete planning workflow can be selected with:

```sh
npx skills add . --skill analyze-and-plan deep-context impact-check extract-patterns decompose-task validate-plan read-files map-impact search-code trace-dependencies --agent codex --copy
```

Keep descriptions concise and load only the relevant standards or task templates. Named skills do not create native agent APIs: use supported, authorized delegation. Consumer `mcp.json` files declare the tools those skills actually use; the client still registers the server, and its executable/authentication prerequisites still apply.

### Shell, filesystem, and Obsidian

```bash
npx skills add justinfischman/ai-dev-tooling --skill shell-execution filesystem-access obsidian-notes
```

These three skills include standalone `mcp.json` declarations to register with your client. `shell-execution` uses `bash-mcp` with your local user privileges. `filesystem-access` requires an explicitly selected absolute `FILESYSTEM_ROOT`; clients without argument interpolation must substitute that path locally. `obsidian-notes` requires Obsidian's Local REST API plugin, an `OBSIDIAN_AUTH_HEADER` secret containing `Bearer <API key>`, and `OBSIDIAN_CA_CERT` pointing to the plugin certificate. Their entrypoints explain registration and scope. Installing a skill does not register MCP servers or supply credentials. The root MCP CLI also exposes `bash`, `filesystem`, and `obsidian`.
