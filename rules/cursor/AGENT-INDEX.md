# Agent Index

## Subagents (`.cursor/agents/`)

| Agent | Purpose |
|-------|---------|
| `maestro-advisor` | Top-level orchestrator — identifies intent from user queries, selects the right specialist subagent, provides wiring decision table and critical rules |
| `maestro-app-builder` | Builds/modifies Maestro apps — main.py, _LazyApp, function_handler.py, handler classes, pyproject.toml, provider extras, facade integration |
| `maestro-service-builder` | Builds/modifies Maestro services — models, repos (DB/Vector/File), service classes, versioned models, package exports, entity refactoring |
| `maestro-wiring-guide` | DI wiring, config resolution, resource registration, profiles/instances, variable resolution, secrets, observability setup, handler variants |
| `maestro-infra-catalog` | Reference catalog of all 16 infra packages — ABCs, methods, implementations, type_keys, sync/async, data types, testing defaults |
| `maestro-cli-reference` | Complete CLI command reference — all commands, subcommands, flags, and options for the maestro tool |
| `di-advisor` | DI internals — dependency-injector providers, containers, overrides, testing with mocks, wiring mechanics |
| `port-infra-implementation` | Ports new infra backends — maps SDK logic onto ABCs, creates typed config, wires with @selectable, consults di-advisor for wiring |
| `knowledge-navigator` | Navigates `_notes/` knowledge base — follows wikilinks recursively, extracts deep context from connected notes, organizes and connects notes, identifies gaps and stale content |

## Project Rules (`.cursor/rules/`)

### Always Apply (Safety Rails + Universal Design Principles)

Loaded into every conversation. Small, critical rules that prevent destructive actions or enforce universal patterns.

| Rule | Purpose |
|------|---------|
| `check-before-overwrite` | Before modifying existing lines, check `git diff`/`git log` — preserve intentional changes; report conflicts |
| `maestro-cli-only` | `.maestro/` config files only modified through the maestro CLI, never direct file edits |
| `verify-against-source` | Verify generated code against actual source definitions, never assume |
| `phase-commit-discipline` | Build/test/commit per phase; pilot one before mass-applying |
| `object-thinking` | Design in objects and abstractions; capabilities belong on classes, not helper modules |
| `single-source-of-truth` | Resource identity (table names, queue names) defined once at the owning class |
| `package-layout-conventions` | Services use `src/` layout; apps use flat layout |

### Glob-Matched (Scoped to File Types)

Only loaded when the agent is working on matching files. Mutating operation rules scoped to handlers, services, and source code.

| Rule | Globs | Purpose |
|------|-------|---------|
| `test-driven-development` | `services/*/src/**`, `apps/**`, `src/di-testing/**` | Tests before code; Red-Green-Refactor cycle |
| `codify-verified-behavior` | same | Every verified behavior must have a test |
| `bug-fix-debugging-workflow` | same | Reproduce with failing test first, fix second |
| `require-structured-logging` | `apps/**`, `services/*/src/**` | MaestroLogger on all mutating handler/service operations |
| `response-serialization-safety` | `apps/**`, `services/*/src/**`, `infra/database/**`, `infra/handler/**` | `default=str` at serialization boundaries |
| `reuse-before-create` | `services/**`, `apps/**`, `src/di-testing/**` | Search for existing repos/services before creating new ones |
| `strict-type-precision` | `**/*.py` | Generics, Literal, overloads, TypeVar — maximum precision |
| `explicit-app-dependencies` | `apps/**/pyproject.toml`, `apps/**/*.py` | Apps declare every service in pyproject.toml |
| `config-domain-alignment` | `**/*.yaml`, `**/*.yml`, `**/config*.py` | Config keys under the domain that owns the concept |
| `graceful-import-fallback` | `**/__init__.py`, `**/_container.py` | Optional deps fail gracefully at import boundaries |

### Agent-Requestable (Referenced by Hook Skills)

Not loaded by default. The `post-change-audit` skill and `query-knowledge-base` skill reference these when needed. Agents can also request them by description match.

| Rule | Triggered By | Purpose |
|------|-------------|---------|
| `update-all-documentation` | `post-change-audit` skill | Update docs for packages YOU directly changed |
| `update-docstrings-and-comments` | `post-change-audit` skill | Update docstrings in files YOU directly changed |
| `remove-dead-code` | `post-change-audit` skill | Review files YOU changed for dead code |
| `consult-knowledge-notes` | `query-knowledge-base` skill | Query `_notes/` for decisions, patterns, and FAQ |

## Project Skills (`.cursor/skills/`)

| Skill | Purpose |
|-------|---------|
| `query-knowledge-base` | **First place to go when something is unclear.** Search `_notes/`, README, AGENTS.md for project context — decisions, patterns, FAQ, integration details |
| `impact-analysis` | Analyze a change request, trace all impacted files, and produce a safe change plan |
| `create-service-app` | Step-by-step workflow for creating a new service + app with database repo, CLI scaffolding, wiring, config, and tests |
| `business-doc-to-app` | Extract features, entities, APIs, and integrations from a business document and map them into Maestro services, apps, and infrastructure |

## User-Level Rules (`~/.cursor/rules/`)

These apply globally across all projects.

| Rule | Purpose |
|------|---------|
| `async-for-io-operations` | Use async for I/O-bound operations |
| `class-design-guidelines` | Composition over inheritance, class size limits, constructor discipline |
| `command-discovery-before-action` | Check for existing commands before manual execution |
| `command-index-sync` | Keep agent index in sync with config changes |
| `command-self-improvement` | Evaluate for reusable command creation after tasks |
| `docstring-requirements` | Docstring standards |
| `error-boundary-components` | Error boundary patterns for React |
| `factory-pattern-libraries` | Use factories, not direct instantiation |
| `implementation-plan-discipline` | Plans are read-only during execution; required phases |
| `improve-agents-from-feedback` | Update agent configs based on conversation corrections |
| `post-change-audit` | Report-only audit after code changes; fix in-scope, report out-of-scope; no auto-fix cascade |
| `input-sanitization` | Validate/sanitize all user inputs |
| `interface-first-design` | All functionality in ABCs; implementations satisfy them |
| `jwt-authorization-required` | All API endpoints require auth (except health) |
| `logging-and-error-handling-standards` | Logging and error handling patterns |
| `never-avoid-breaking-tests` | Fix code, update tests; never avoid breaking them |
| `never-commit-agents-md` | AGENTS.md files never committed to git |
| `never-relax-constraints` | Fix code to meet constraints, never weaken them |
| `no-hardcoded-credentials` | Use env vars or secret stores for credentials |
| `no-symlinks-in-git` | Never commit symlinks |
| `pydantic-for-validation` | Use Pydantic for data validation |
| `python-naming-conventions` | Python naming standards |
| `require-type-hints` | Full Python type annotations, no `Any` |
| `require-typescript-interfaces` | Full TypeScript types, no `any` |
| `solid-principles` | SRP, OCP, LSP, ISP, DIP enforcement |
| `typescript-naming-conventions` | TypeScript naming standards |
