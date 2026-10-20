# Universal agent tooling installer: implementation plan

Status: Historical. Superseded by the TypeScript rebuild; see [the architecture](../docs/ARCHITECTURE.md) and [CHANGELOG](../CHANGELOG.md).

Historical plan: JavaScript source paths and archive references below describe earlier work. The current layout and cleanup are recorded in [the TypeScript migration plan](typescript-migration-plan.md).

## Objective and implementation boundary

Deliver an npm-installable, executable package that reads an installable directory, resolves its dependencies, and installs portable content under `~/.agents`. The package must work from an unrelated current directory, without relying on this repository's checkout. This document is the requested planning deliverable. Implementation is now authorized and in progress; personal-home installation, publication, and commits remain outside scope.

The user chose **Markdown agents only**. Existing examples containing `agents/*.json` are superseded by `agents/*.md`. The root `AGENTS.md` is the source directory's authoring policy, not another automatically installed agent or a file to overwrite in the user's home.

## Diagnosis and preservation

The current package is private; its exported executable is primarily an MCP client installer. An untracked `bin/tooling-cli.mjs` is an incomplete competing entrypoint. The current metadata parser recognizes restricted regex/JSON-list syntax instead of normal YAML. Rules are represented as `skills/rule-*`; MCP configuration comes from a custom catalog. Existing instructions explicitly require separate Skills CLI selection, contradicting automatic dependency installation requested here.

The checkout contains extensive modified, deleted, and untracked files from an interrupted agent/skill split. Preserve its **current filesystem contents**, including untracked agents and resources. Never restore HEAD over them. Before moving files, record an inventory and content hashes, inspect the existing handoff plan, and take a recoverable local snapshot outside package output. Keep the old handoff as historical context; this plan replaces its product direction. No cleanup command may run against existing personal installations.

## Product model and canonical source contract

Agents are executable role definitions: responsibility, process, delegation, and expected output. Skills are reusable instructions explaining how to accomplish a task, with complete references/templates in their capsule. Rules are reusable constraints/conventions. MCP definitions are inert configuration data for external tools. Installing content never runs an MCP service, downloads its runtime, resolves credentials, or sends it to a client automatically.

Use a source root containing optional `agents/`, `skills/`, `rules/`, and `mcp/` directories plus optional `AGENTS.md`. At least one installable item is required. Root policy and unknown ancillary files are not installed. Unknown metadata keys may be retained; incorrectly typed known keys are errors.

```text
source/
  agents/<name>.md
  agents/resources/<name>/...        # optional portable agent resources
  skills/<name>/SKILL.md
  skills/<name>/references/...       # optional
  skills/<name>/templates/...        # optional
  rules/<name>/SKILL.md              # same capsule format, no input_schema
  mcp/<file>.json                    # { "mcpServers": { "name": {...} } }
  AGENTS.md
```

Use one real YAML parser and centralized validation. Names must match their filename/folder, be lowercase slug identifiers, and reject path components. Agent frontmatter requires `name` and nonempty `description`; `skills`, `rules`, `tools`, and `agents` are arrays when present. Skill frontmatter requires `name`, `description`, `keywords` (string array), and `input_schema` (JSON Schema-compatible object). Rule frontmatter requires `name`, `description`, and `keywords`, and rejects `input_schema`. All entrypoints require nonempty bodies; agents require a meaningful expected-output section during bundled-content review.

Validate standard MCP transport fields: local configurations require a nonempty `command`, with string-array `args` and string-valued `env` when present; remote configurations require a valid HTTP(S) `url`, with string-valued `headers` when present. Reject conflicting local/remote transport forms and incorrectly typed fields. Preserve compatible transport and extension fields plus environment placeholders. During catalog migration, remove catalog-only fields such as `scope` and descriptive labels from runtime configurations; descriptions belong in source documentation.

Normalize YAML syntax mistakes such as missing colons during migration; public source validation reports them precisely rather than guessing. Support JSON Schema primitive types; represent datetime as `{type: string, format: date-time}`. Validate the schema document, not hypothetical runtime prompt values. Do not fabricate object input contracts for existing skills; select string input only where their actual prose accepts free-form prompts.

Skills may additionally declare `mcp`, `skills`, `agents`, and `rules` dependency arrays. These additive fields are needed because the provided skill example has no way to declare required MCP servers. Use these same fields on rules only where genuinely necessary; use `mcp` on agents for a server used without a qualified tool. Canonical dependency metadata is the source of truth; generated catalogs are derived and never required for arbitrary external directories.

Rule ambiguity is resolved explicitly: a slug string in `rules` is a named rule dependency and must exist; strings containing whitespace are inline prose for compatibility with the user's example. The preferred unambiguous inline form is `{inline: "constraint text"}`. Do not silently treat a misspelled slug as prose. Inline rules stay in the agent and create no installed rule capsule.

Unqualified agent tools are client capabilities and create no MCP dependency. `server.tool` and `server.*` require the named MCP server. Tool qualification uses the first dot; server names cannot contain dots. Explicit `mcp` dependencies cover additional server relationships. Validate missing dependencies before writes; source directories are self-contained and cannot silently borrow dependencies from whatever happens to be installed.

## Universal destination and ownership

```text
~/.agents/
  agents/<name>.md
  agents/resources/<name>/...
  skills/<name>/...
  rules/<name>/...
  mcp.json                           # standard mcpServers object
  .installer/state.json              # versioned ownership/provenance
  .installer/transactions/...         # crash recovery journals/backups
```

Allow `--home <directory>` to change the universal root for tests and explicit isolated installations. Document that it denotes the `.agents` root, not the operating-system home. Default via the OS home API. Copy capsule resources and agent resources; preserve relative local links. An agent's resource boundary encompasses its Markdown entrypoint and `agents/resources/<name>/`. A skill/rule boundary encompasses its entire capsule. Local resource references must remain within those boundaries; intentional links to the installed entrypoint or resources of a declared dependency are also allowed and must be validated against the resolved closure and destination layout. Report undeclared cross-item links, arbitrary escapes, and unresolved installed links. Review and update migration links deliberately when source layout changes; do not rewrite prose mechanically to conceal broken dependencies.

State records item kind/name, source identity, content digest, installed file digests, explicit selections, dependency edges, owned MCP keys, and owned links. Use typed IDs (`agent:name`, `skill:name`, `rule:name`, `mcp:name`) so equal names across kinds are legal. A local source identity is its normalized absolute real path; content digests identify revisions. State is private installer bookkeeping and cannot replace standard `mcp.json`.

Dependency cycles are **allowed**: agent delegation and agent/skill references can be recursive. Traverse with visited typed IDs and install the finite closure once. Sort IDs and edges for deterministic plans; do not invent an impossible topological order inside a cycle. Missing nodes and conflicting definitions are errors, with a dependency chain showing why the item was required.

Default collisions fail before any writes. Identical managed content is a no-op. Updating a selection from its existing source requires an explicit `--update`; source replacement requires explicit `--replace` and is still blocked for locally modified managed files or unmanaged destination files. Keep ownership of shared dependencies across all selected roots; replacing shared content must report affected selections and reject incompatible provenance. Never overwrite a user's unmanaged file or MCP server key on the basis of its name alone.

`remove` removes explicit selections and only their newly orphaned, unchanged owned dependencies. Keep dependencies referenced by other selections. Preserve modified owned content and report it; leave unmanaged files and server keys untouched. A corrupt or missing state file is an error for destructive operations, not permission to infer ownership from paths. Track client links separately; remove only unchanged links the installer created.

## Command surface

Retain package identity `@justinfischman/ai-dev-tooling` and one public `ai-dev-tooling` executable. Make the package publishable and document local tarball/global/npm-exec usage without publishing during implementation.

Source arguments are explicit; bundled content is selected through a documented `--bundled` option resolved relative to the installed module. Never depend on a manifest found in the process's current directory. Preserve environment placeholders in MCP configurations verbatim.

| Command | Contract |
| --- | --- |
| `validate <source>` | Parse and validate all content/dependencies; print actionable diagnostics; no destination writes. |
| `list <source>` | List typed items and summaries. |
| `plan <source> [kind:name ...]` | Show complete dependency closure, provenance, destination operations, and conflicts. |
| `install <source> [kind:name ...]` | Execute that plan; omitted selection installs all items only with explicit `--all`. |
| `install ... --dry-run` | Same read-only result as plan; never creates root/lock/staging files. |
| `status` | Report managed selections, drift, MCP entries, and links. |
| `remove <kind:name ...>` | Preview and remove selections plus safe orphaned dependencies; supports dry-run. |
| `link <kind:name> --target <path>` | Create an explicit client-selected symlink to installed content; fail if destination exists. |

Support structured `--json` output for plans/status and stable documented nonzero exit categories. Require full typed selections when ambiguous. Link accepts installed agent files, skill/rule directories, or the merged `mcp.json`; it does not translate metadata, merge client configuration, or promise compatibility with every client. Do not build client adapters until a specific client need is established.

Version one supports **local directories**, including repositories already cloned by users. Remote Git acquisition is a later optional module with pinned refs, explicit network use, and temporary checkout lifecycle; it is not necessary for the stated directory/repository goal. Reject URLs with a clear local-clone instruction instead of partially implementing remote trust or caching.

## Transaction and filesystem contract

Parse, resolve, validate source paths, inspect destination drift/collisions, and calculate all operations before changing destination. Reject source symlinks and special files in installable content, unsafe names, traversal, and nested destination symlinks that redirect writes outside the universal root. Allow explicitly created client links only through `link`. Recheck critical paths/digests under an exclusive installer lock before commit.

Stage copies on the destination filesystem, generate merged MCP configuration preserving unmanaged keys, and journal backups plus operation intent before replacing files. Commit through atomic per-path renames and write state last. A multi-file install is not a single filesystem-atomic operation: rollback on ordinary failure, and recover interrupted journals before subsequent mutation. Fault injection must prove recovery. Never expose half-written JSON. Fail safely for lock contention, permissions, malformed existing `mcp.json`, insufficient space, or interrupted cleanup. Redact config environment values from diagnostic output and state; store digests/provenance rather than raw secrets.

## Module and file ownership

Use ESM JavaScript and the existing Node test runner unless repository inspection reveals a concrete reason to change. Pin new runtime dependency versions and update the lockfile. Keep `bin/ai-dev-tooling.mjs` as a thin argument dispatcher.

| File/module | Responsibility |
| --- | --- |
| `lib/formats.mjs` | YAML/JSON parsing, schema validation, typed IDs, diagnostics. |
| `lib/source.mjs` | Discover external/bundled directories, inventories, safe resource paths. |
| `lib/dependencies.mjs` | Resolve closure and dependency explanations deterministically. |
| `lib/plan.mjs` | Read-only destination comparison, collisions, installs/removals. |
| `lib/state.mjs` | Versioned provenance and drift detection. |
| `lib/transaction.mjs` | Locks, staging, journal, commit, rollback/recovery. |
| `lib/mcp.mjs` | Standard server parsing, key merging, preservation, validation. |
| `lib/links.mjs` | Explicit links and link ownership. |
| `lib/cli.mjs` | Commands, text/JSON rendering, exit mapping. |
| `bundled/{agents,skills,rules,mcp}/` | Repository-owned installable content using exactly the external-source contract. |
| `legacy/` | Preserved obsolete installers/catalogs/resources where needed; excluded from published executable behavior. |
| `scripts/build-catalog.mjs` | Deterministic optional bundled catalog/INDEX generation. |
| `tests/` and `tests/fixtures/` | Contract, transaction, dependency, and tarball integration coverage. |
| `README.md`, `docs/format.md`, `docs/cli.md`, `AGENTS.md` | Public usage/schema and accurate repository authoring responsibilities. |

Do not maintain two installers or dual metadata schemas. Review legacy commands and tests individually: preserve useful behaviors/tests in the new modules, archive obsolete client cleanup scripts, and replace contradictory generated catalog checks. Package `files` includes executable/lib/bundled/docs and excludes legacy snapshots, tests, and local state.

Reuse applicable async I/O, conflict preflight, configuration-preservation, temporary replacement, and backup patterns from `scripts/mcp-install.mjs`; retain useful resource/name/symlink validation from the catalog builder. Replace the builder's blanket cycle rejection with finite graph traversal for declarative dependencies. Reuse behavior rather than preserving obsolete public interfaces.

## Ordered execution phases

1. **Preserve and map.** Inventory the dirty tree, current content ownership, references, package commands, and generated artifacts. Produce a migration map with source/destination hashes. Identify intentional deletions without resurrecting them. Determine which MCP catalog entries can become standard configurations and which installer-specific values require reviewed conversion.
2. **Define and validate contracts.** Implement parsing/schema/diagnostic modules and fixtures first. Settle the above documented defaults, add format docs, and validate representative agent/skill/rule/MCP source folders. No installer writes yet.
3. **Build dependency planning.** Implement typed discovery, recursive closure, cycles, qualified-tool inference, deterministic plans, and source safety. Provide `validate`, `list`, `plan`, and dry-run. Missing and ambiguous dependencies fail with precise traces.
4. **Build managed installation.** Implement state, MCP preservation, conflict/drift checks, transactions/recovery, install/update/removal, and locks against isolated test roots. Verify failure recovery before adding links.
5. **Add explicit links.** Add link/status behavior, target conflict checks, and owned-link cleanup. Verify content remains portable without source checkout and document client interpretation limitations.
6. **Migrate bundled content.** Move the current agent/skill/resources content into `bundled`, extracting actual rules into rule capsules. Convert MCP declarations/configs and canonical dependencies. Review every entrypoint's classification and meaning; preserve behavior, resource templates, and relative references. Eliminate embedded duplicate agent/workflow definitions and competing installation guidance. Use a small representative pilot before bulk migration; then validate the entire bundle. Archive only genuinely obsolete implementations.
7. **Package and documentation.** Switch the single executable to the new CLI, remove `private`, align package exports/files/lockfile, regenerate optional catalogs, and update README/authoring guide to automatic dependencies and universal installation. Document local directory examples, inline rules, schema, collisions, drift, remove, dry-run, links, and MCP configuration/runtime distinction.
8. **Audit and release verification.** Run fresh build/check/tests; inspect final migration hashes and diff for content loss. Pack a tarball and install/run it in an unrelated temporary directory with a temporary universal root. Verify the executable and full dependency installation from both external fixture sources and packaged bundled content. Report achieved behavior and any real limitations; do not publish, commit, or modify personal home without a separate request.

Phases 2–5 produce a runnable core before bulk content migration. Independent schema fixtures, migration classification, and docs may be developed concurrently after contracts are stable; transaction work and callers must follow agreed interfaces. Planning, migration preservation, dependency validation, and final package smoke checks may never be skipped. Bounded catalog generation may be skipped only when the package does not ship derived catalogs.

## Acceptance and test matrix

- A single agent selection automatically installs its skills, named rules, recursive agents, qualified-tool MCP servers, and MCP dependencies of its skills. Inline rules and unqualified tools create no bogus dependencies.
- YAML block lists, JSON-style YAML lists, quoted text, multiline descriptions, and nested input schemas work; malformed and mismatched metadata fails with file/field locations. Markdown agents are accepted and agent JSON entrypoints are rejected clearly.
- Recursive/cyclic/shared dependencies install once, preserve deterministic plans, and survive removing one of several selected roots. Missing dependencies fail without changing destination.
- Capsules and portable agent resources retain all bytes and valid relative links; install works after source removal. Capsule boundaries prevent traversal and external symlink copying.
- Multiple standard MCP source files combine into one `mcp.json`; duplicate source server keys fail. Existing unmanaged entries remain byte-semantically unchanged, and owned removal leaves them intact. Secrets are not printed or copied into provenance.
- Dry-run performs no writes, repeated install is idempotent, same-source update is explicit, collisions fail, and user edits block overwrite/removal. Malformed state/configuration fails safely.
- Inject failures during each commit boundary and simulate interruption; verify rollback/recovery restores content and state. Concurrent mutations cannot race. Nested destination links cannot redirect operations.
- Link creation uses the installed universal item, fails on existing targets, and never deletes an unrelated file/link. JSON status identifies drift and provenance without sensitive values.
- Tests use temporary sources, roots, links, and homes only; no real `~/.agents`, client folders, MCP process launches, or external credentials.
- `npm run build`, `npm run check`, and `npm test` pass; `npm pack` includes all runtime modules and bundled resources, and package metadata declares pinned runtime dependencies that npm installation resolves. Dependencies are not assumed to be physically embedded unless explicitly configured with `bundledDependencies`. A tarball installed via npm into an independent temporary prefix executes successfully outside the checkout and installs a full fixture closure. Verify shell exit status and executable permissions, not merely module imports.
- Every bundled item meets its common format and resolves dependencies; migration inventory accounts for every retained file. README examples are exercised as integration scenarios.

## Plan impact check and remaining risks

This is a product change, not a parser patch. It affects package publication, CLI behavior, source layout, manifests/catalog scripts, cleanup scripts, tests, repository guidance, and every content dependency declaration. The old explicit-install rule must be removed as stale, rather than obeyed while claiming recursive installation. Existing client-specific instructions may remain reference material only if clearly scoped and consistent with universal installation.

The highest risks are content loss in the dirty tree, ambiguous legacy dependencies, invented input schemas, accidental overwrite of existing universal installations, and claims of cross-client compatibility that the CLI cannot enforce. The preservation inventory, reviewed migration, strict preflight, drift ownership, and generic explicit links address these risks. Standard MCP configuration cannot guarantee installed executables or credentials; report that distinction accurately.

Before phase 2, confirm naming against current content and select a schema validator/parser compatible with the declared Node engine. Before phase 6, inspect actual existing resource references and MCP catalog values; report conversion blockers individually instead of assigning generic placeholder metadata. These are implementation investigations, not approval gates. No unresolved issue prevents starting the staged local implementation after this requested plan boundary.

Plan validation: each requirement maps to a source contract, runtime module, phase, and observable acceptance test. Dependency ordering keeps mutation behind validated planning; migration follows a working installer; final verification exercises the distributable artifact rather than the checkout alone.

## Execution progress

- [x] Preserve current legacy files with verified SHA-256 inventory in `legacy/preservation-inventory.json`.
- [x] Pin real YAML parser (`yaml@2.9.1`, Node >=14.6).
- [x] Implement source/dependency contracts and managed transaction engine.
- [x] Switch executable, package, complete bundled example and documentation.
- [x] Run contract, recovery and isolated tarball verification (29 tests pass; build/check pass).

Migration boundary: the existing authored collection is preserved under `legacy/` without claiming it meets the new contract. A small complete pilot ships under `bundled/`; bulk editorial conversion requires individual review and is deferred rather than assigning invented metadata.

Verification: `npm run build`, `npm run check`, and `npm_config_cache=/private/tmp/ai-dev-tooling-npm-cache npm test` pass. The cache override confines npm writes to an allowed temporary directory; it is not required outside this sandbox. The tarball test performs a real prefix installation and invokes the installed executable from another directory with an isolated universal root. All 401 legacy preservation hashes rechecked after implementation.

Final verification after update/pruning, provenance, and post-state rollback regressions: all 29 tests pass. Runtime `lib/` files are explicitly unignored in `.gitignore` and visible to Git.

Final contract hardening verified: all 29 tests pass, including rejection of array-shaped ownership maps and invalid existing MCP entries, and source snapshot checks for every selected item. Build/check pass.

## Collection normalization follow-up (2026-10-11)

Completed the remaining collection migration into the packaged `bundled/` source:

- All 35 historical agents now use Markdown/YAML role definitions with declared dependencies and owned resources. With the pilot roles, the active collection has 37 agents.
- All 74 historical skill capsules are represented: 42 task skills and 32 rule capsules. With pilot capsules, there are 44 skills and 33 rules. Required keywords and input schemas were added where missing; generic string prompt schemas describe the existing input rather than inventing structured requirements. Compatible extra frontmatter remains intact.
- All nine historical MCP catalog configurations are represented in standard MCP files, preserving commands, arguments, and environment placeholders. With the pilot server, the collection contains ten servers.
- Existing resources remain within their owning capsules. Seven skill resources received targeted portability or authoring-format corrections; one agent-owned advisor template received canonical frontmatter and output-format corrections. Other owned resources retain their archived bytes.
- Legacy definitions and implementation remain immutable in `legacy/`, verified against the preservation inventory. Documentation now identifies `bundled/` as the complete normalized active collection.

Validation: `npm run build` and `npm run check` each validate all 124 items. All 33 tests pass, including complete transitive closure checks, archive hash checks, extra metadata preservation, owned resource preservation, installation of the complete collection into an isolated temporary root, and npm tarball installation outside the checkout. The tarball includes all 37 agent, 44 skill, 33 rule, and ten MCP definitions and excludes the archive. The sandbox test run used a temporary npm cache with offline mode; no personal installation root or client configuration was modified.
