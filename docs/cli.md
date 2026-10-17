# CLI contract

`src/cli.ts` is the TypeScript entrypoint. Run `npm run build` before using `node dist/src/cli.js` in a checkout; the npm-installed `ai-dev-tooling` command runs the same compiled entrypoint.

`ai-dev-tooling` accepts local directories and typed item selectors: `agent:name`, `skill:name`, `rule:name`, and `mcp:name`. Quote wildcard selectors such as `'skill:*'`, `'skill:devlang-*'`, or `'agent:codebase-graph-?cout'` so your shell does not expand them. `*` matches zero or more characters and `?` matches one character within the name; kinds must be literal. Character classes, braces, path globs, and untyped `*` are unsupported. Matches are deduplicated and sorted, and any unmatched pattern fails the whole command. Exact IDs retain their existing validation and conflict behavior.

| Command | Behavior |
| --- | --- |
| `validate <source>` | Validate formats, references, and every dependency. |
| `list <source>` | List names and descriptions. |
| `plan <source> <IDs...>` | Show dependency closure, file operations, and conflicts. |
| `install <source> <IDs...>` | Commit the reviewed plan. |
| `status` | Report ownership, selections, links, and drift. |
| `remove <IDs...>` | Remove selections and unchanged orphan dependencies. |
| `link <ID> --target <path>` | Create an owned symlink to installed content. |
| `connect <client> <IDs...>` | Project installed selected dependencies into native client paths. |
| `disconnect <client> <IDs...>` | Remove unchanged managed client contributions. |

Use `--bundled` in place of the source argument for the included collection. Source commands require explicit IDs or `--all` for plan/install. `--home <directory>` selects the universal `.agents` root; default is the OS home plus `.agents`. `--json` emits structured results. Install/remove support `--dry-run`. `--update` allows same-source revisions and `--replace` allows source changes subject to shared ownership and drift checks. Existing unmanaged files and MCP keys are never taken over.

Exit 0 indicates success, 1 invalid input or runtime failure (including connection collisions or drift), and 2 a planned installation/removal conflict. Plans expose paths and dependency explanations without file payloads or environment values. Errors are written to stderr.

The root contains `agents/`, `skills/`, `rules/`, merged `mcp.json`, and private `.installer/` ownership/journal files. MCP configuration is copied without starting processes. During explicit connection, `${AI_DEV_TOOLING_HOME}` in local MCP command, arguments, and environment values resolves to the absolute `--home` root. Installation leaves it unchanged; clients handle other environment placeholders and metadata. Explicit links target an installed agent file, skill/rule capsule, or merged `mcp.json` for an installed MCP ID. Existing targets cause failure.

Mutations acquire an exclusive lock, recheck preconditions, journal backups, replace individual files atomically, and write state last. Ordinary failures roll back; interrupted transactions are recovered on a later mutation. A whole multi-file installation is not one atomic filesystem operation. Source/destination symlinks cannot redirect installer writes. Remove preserves drifted items and unrelated MCP keys; corrupted ownership never grants permission to delete.


Client commands accept one or many typed IDs, or explicit `--all`; omitted selections fail. Supported client IDs are `opencode`, `claude-code`, `codex`, `chatgpt-desktop`, and `claude-desktop`. `--user-home <directory>` chooses the client home while `--home` remains the universal content root. Both commands support `--dry-run` and `--json`. Dry-run returns a redacted operation summary and writes nothing. Connecting additional roots retains existing connections; disconnecting roots retains shared dependencies.

Client connections track generated derivatives, individual symlinks, selected MCP keys, and managed instruction contributions. They preserve unrelated settings, reject unmanaged collisions and managed drift, and use a separate recovery journal under the universal installer lock. Codex and ChatGPT desktop share physical configuration ownership. An interrupted connection is recovered by a later connection command using the same `--user-home`; another client home cannot authorize its external recovery writes. Disconnect live connections before removing universal items that they use. Generated client projections are snapshots: reconnect after a universal update to refresh them. Skill symlinks read their universal capsule directly; Claude desktop ZIP exports need regeneration and manual re-upload. Desktop manual exports do not claim automatic activation. See [client compatibility](client-compatibility.md).

Bundled selection examples use actor roles, such as `agent:code-repository-analyzer` or `agent:software-engineer`, and procedural tasks, such as `skill:answer-question` or `skill:write-code`. Either selection installs its declared transitive closure. See the [bundled migration map](format.md#bundled-catalog-migration) when replacing older task-shaped actor selections.


Install the Devlang skill and its MCP dependency, then explicitly connect them:

```sh
ai-dev-tooling install --bundled skill:devlang
ai-dev-tooling connect codex skill:devlang --dry-run
ai-dev-tooling connect codex skill:devlang
```

The client launches the installed Python server through `uv`; install `uv` separately. The read-only lookup reads the live `~/.devlang/schema/devlang.xsd`, or `DEVLANG_SCHEMA_PATH`; individual calls can provide a schema path override. Use the same `--home <directory>` on installation and connection when selecting a custom root.


## Wildcard selections

Every command accepting item selections supports the same quoted typed patterns: `plan`, `install`, `remove`, `link`, `connect`, and `disconnect`. `validate`, `list`, and `status` remain whole-catalog commands; client names, source directories, `--home`, and `--target` paths are not item selectors.

| Command | Pattern catalog |
| --- | --- |
| `plan`, `install` | Items in the selected local or bundled source; dependencies still install transitively. |
| `remove` | Managed installed **root selections**, including IDs no longer present in the source. Remaining agents/rules retain their dependent skills; unchanged orphan dependencies are removed. |
| `connect`, `link` | All managed installed items, including dependencies. `link` must match exactly one item for its single target; ambiguous matches fail. |
| `disconnect` | Root selections connected to that client and `--user-home`, preserving other roots and shared dependencies. |

Patterns never bypass ownership, drift, connected-item protection, or dependency reference counts. Missing/ambiguous patterns fail before new item/configuration writes. Unmanaged legacy directories are not selected or removed. Use either `--all` or explicit selectors on commands supporting `--all`, not both; `remove` does not support `--all`.

```sh
node dist/src/cli.js remove 'skill:devlang-*' --dry-run
node dist/src/cli.js remove 'skill:devlang-*'
node dist/src/cli.js install --bundled 'skill:*'
node dist/src/cli.js connect codex 'skill:*' --dry-run
node dist/src/cli.js disconnect codex 'skill:devlang-*'
```

Disconnect connected roots before removing their universal content. To refresh all independently selected skills, remove `'skill:*'` and reinstall `--bundled 'skill:*'`; skills still required by retained agents remain installed. Choose the same `--home` throughout and the original `--user-home` for client connections. An unmatched pattern reports an error rather than silently selecting everything.
