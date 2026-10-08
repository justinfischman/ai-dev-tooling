# Skills tool portability audit

Audited all 107 canonical skill capsules and their 361 authored files (excluding the macOS `.DS_Store` metadata file), including entrypoints, references, templates, server declarations, installers and validators. This report records 251 changed references grouped into 97 findings, with every affected path listed.

Server declarations, supported installer adapters, and executable installer/static-check interfaces are intentionally retained: these are actual integration/CLI dependencies, not model-callable client APIs. Domain-code examples are not tool invocations. Historical client metadata remains a clearly conditional example; restrictions map to operation capabilities rather than spelling.

The instruction contract requires capability discovery, exact advertised identifiers and schemas, execution wrappers, semantic role restrictions, and honest optional/essential dependency handling. It does not grant direct I/O rights to procedures or expand permissions.

Validation: `npm run build`, `npm run check`, and `npm test` passed (107 capsules, 22 tests). Static instruction review and repository tests cannot prove runtime integration availability in every client; the revised skills require verification in the running client before invocation.

## 1. Generic availability wording does not define discovery, exact invocation, execution boundaries, or missing dependencies; literal $ARGUMENTS is client-specific.

Paths:

- `skills/safe-modify-api-endpoint/SKILL.md`
- `skills/safe-change-function-signature/SKILL.md`
- `skills/impact-check/SKILL.md`
- `skills/safe-extract-function/SKILL.md`
- `skills/typescript-naming-conventions/SKILL.md`
- `skills/factory-pattern-libraries/SKILL.md`
- `skills/change-audit/SKILL.md`
- `skills/docstring-requirements/SKILL.md`
- `skills/devlang-architecture/SKILL.md`
- `skills/validate/SKILL.md`
- `skills/project-advisor-generator/SKILL.md`
- `skills/go/SKILL.md`
- `skills/review-python-file/SKILL.md`
- `skills/devlang-qa/SKILL.md`
- `skills/update-docs/SKILL.md`
- `skills/devlang-bug/SKILL.md`
- `skills/python-naming-conventions/SKILL.md`
- `skills/general-purpose/SKILL.md`
- `skills/walk-project-notes/SKILL.md`
- `skills/devlang-quick/SKILL.md`
- `skills/execute-plan/SKILL.md`
- `skills/codebase-memory-codebase-memory-scout/SKILL.md`
- `skills/code-review/SKILL.md`
- `skills/extract-patterns/SKILL.md`
- `skills/decompose-task/SKILL.md`
- `skills/devlang-standards/SKILL.md`
- `skills/deep-explore-and-group/SKILL.md`
- `skills/read-files/SKILL.md`
- `skills/devlang-orchestrator/SKILL.md`
- `skills/answer-question/SKILL.md`
- `skills/list-structure/SKILL.md`
- `skills/codebase-memory-codebase-memory-auditor/SKILL.md`
- `skills/safe-modify-dict-key/SKILL.md`
- `skills/codebase-memory-codebase-memory/SKILL.md`
- `skills/write-tests/SKILL.md`
- `skills/devlang-business/SKILL.md`
- `skills/safe-rename-symbol/SKILL.md`
- `skills/review-react-component/SKILL.md`
- `skills/safe-add-dependency/SKILL.md`
- `skills/conversation-handoff/SKILL.md`
- `skills/orchestrate-change/SKILL.md`
- `skills/validate-plan/SKILL.md`
- `skills/improve-agents/SKILL.md`
- `skills/git-commit-detailed/SKILL.md`
- `skills/manage-packages/SKILL.md`
- `skills/devlang-task/SKILL.md`
- `skills/error-boundary-components/SKILL.md`
- `skills/trace-dependencies/SKILL.md`
- `skills/veracode-compliance/SKILL.md`
- `skills/devlang-performance/SKILL.md`
- `skills/dependency-management/SKILL.md`
- `skills/map-impact/SKILL.md`
- `skills/safe-update-dependency/SKILL.md`
- `skills/software-engineering-patterns/SKILL.md`
- `skills/devlang-execute-plan/SKILL.md`
- `skills/testing-standards/SKILL.md`
- `skills/safe-delete-code/SKILL.md`
- `skills/write-code/SKILL.md`
- `skills/deep-context/SKILL.md`
- `skills/search-code/SKILL.md`
- `skills/safe-move-file/SKILL.md`
- `skills/safe-add-import/SKILL.md`
- `skills/devlang-security/SKILL.md`
- `skills/safe-copy-paste-code/SKILL.md`
- `skills/refactor/SKILL.md`
- `skills/analyze-and-plan-alternative/SKILL.md`

Existing wording:

```text
Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.
```

Replacement:

```text
Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.
```

## 2. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-docstring-requirements/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Docstring Requirements

Every public class, method, and function must have a docstring with Args, Returns, and Raises sections.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Docstring Requirements

Every public class, method, and function must have a docstring with Args, Returns, and Raises sections.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 3. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-input-sanitization/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Input Sanitization

Sanitize and validate all external input at boundaries before processing.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Input Sanitization

Sanitize and validate all external input at boundaries before processing.

```

## 4. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-python-naming-conventions/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Python Naming Conventions

Follow standard PEP 8 naming: snake_case modules and functions, PascalCase classes, UPPER_SNAKE constants.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Python Naming Conventions

Follow standard PEP 8 naming: snake_case modules and functions, PascalCase classes, UPPER_SNAKE constants.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 5. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-logging-and-error-handling-standards/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Logging And Error Handling Standards

Use structured logging (`extra={}`). Never use bare `except:`. Never print in production code.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Logging And Error Handling Standards

Use structured logging (`extra={}`). Never use bare `except:`. Never print in production code.

```

## 6. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-command-self-improvement/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Self Improvement

Evaluate recurring workflows for extraction into reusable commands.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Self Improvement

Evaluate recurring workflows for extraction into reusable commands.

```

## 7. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-never-relax-constraints/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Relax Constraints

When code violates a type constraint, interface contract, or validation rule: fix the code, never weaken the constraint. Do NOT change fields to `type` or `dict`.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Relax Constraints

When code violates a type constraint, interface contract, or validation rule: fix the code, never weaken the constraint. Do NOT change fields to `type` or `dict`.

```

## 8. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/shell-execution/SKILL.md`

Existing wording:

```text


# Shell Execution

Use this skill for shell commands or background processes requested by the user.

## Setup

Requires Node.js and npm. Register the `bash` server from [mcp.json](mcp.json) using your client's MCP settings, then reconnect. Skills CLI delivers this declaration; it does not register or start the server. No repository checkout is required.

## Workflow

1. Confirm the command, working directory, and requested operation. This server runs with the local user's privileges; it provides no sandbox or read-only mode.
2. Use `run` with an explicit working directory and timeout. Quote values safely and never construct commands from untrusted input.
3. Use `run_background` for a requested long-running process; retain its identifier and stop only processes started for this task.
4. Report exit status and relevant output. Read saved overflow output only when needed; keep credentials out of commands and reports.

Server documentation: [tinywind/bash-mcp](https://github.com/tinywind/bash-mcp).

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Shell Execution

Use this skill for shell commands or background processes requested by the user.

## Setup

Requires Node.js and npm. Register the `bash` server from [mcp.json](mcp.json) using your client's MCP settings, then reconnect. Skills CLI delivers this declaration; it does not register or start the server. No repository checkout is required.

## Workflow

1. Confirm the command, working directory, and requested operation. This server runs with the local user's privileges; it provides no sandbox or read-only mode.
2. Use `run` with an explicit working directory and timeout. Quote values safely and never construct commands from untrusted input.
3. Use `run_background` for a requested long-running process; retain its identifier and stop only processes started for this task.
4. Report exit status and relevant output. Read saved overflow output only when needed; keep credentials out of commands and reports.

Server documentation: [tinywind/bash-mcp](https://github.com/tinywind/bash-mcp).

```

## 9. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/analyze-and-plan/SKILL.md`

Existing wording:

```text


# Plan a code change

Use available, authorized agent capabilities. Never read, search, or write project files directly; delegate I/O. Before dispatch, honor [the role's tool restrictions](references/client-capabilities.md). Run independent agents in parallel; wait for an output before dispatching an agent that requires it.

1. Clarify the requested change, purpose, scope and constraints.
2. Invoke `deep-context` for the affected area and goal. Request targeted `read-files` follow-ups for gaps.
3. Invoke `impact-check` with the change map and proposed behavior; retain its risk rating and update order.
4. Validate pattern alignment; use `extract-patterns` only if the canonical pattern remains unclear. Require interfaces before implementations, complete types without `Any`, strict contracts, constructor injection, composition and at most three inheritance levels. Account for all implementations, exports, tests and documentation.
5. Invoke `decompose-task`, then `validate-plan`; resolve required revisions before finalizing.
6. Assemble [the implementation plan](templates/implementation-plan.md) and report using [the output contract](templates/role-output.md).

Cite file paths or symbols from gathered evidence, recommend an approach with its tradeoff, and keep the result concise. Include tests, documentation, dependency ordering and breaking-change risks. Do not relax constraints, invent reverse dependencies or add methods only to concrete implementations. Decompose classes with six or more dependencies or multiple responsibilities.

Use the canonical skills listed in `dependencies`; install missing ones before their steps. Named skills do not create native agent APIs.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Plan a code change

Use available, authorized agent capabilities. Never read, search, or write project files directly; delegate I/O. Before dispatch, honor [the role's tool restrictions](references/client-capabilities.md). Run independent agents in parallel; wait for an output before dispatching an agent that requires it.

1. Clarify the requested change, purpose, scope and constraints.
2. Invoke `deep-context` for the affected area and goal. Request targeted `read-files` follow-ups for gaps.
3. Invoke `impact-check` with the change map and proposed behavior; retain its risk rating and update order.
4. Validate pattern alignment; use `extract-patterns` only if the canonical pattern remains unclear. Require interfaces before implementations, complete types without `Any`, strict contracts, constructor injection, composition and at most three inheritance levels. Account for all implementations, exports, tests and documentation.
5. Invoke `decompose-task`, then `validate-plan`; resolve required revisions before finalizing.
6. Assemble [the implementation plan](templates/implementation-plan.md) and report using [the output contract](templates/role-output.md).

Cite file paths or symbols from gathered evidence, recommend an approach with its tradeoff, and keep the result concise. Include tests, documentation, dependency ordering and breaking-change risks. Do not relax constraints, invent reverse dependencies or add methods only to concrete implementations. Decompose classes with six or more dependencies or multiple responsibilities.

Use the canonical skills listed in `dependencies`; install missing ones before their steps. Named skills do not create native agent APIs.

```

## 10. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-async-for-io-operations/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Async For Io Operations

Use async/await for all I/O-bound operations (network, database, file streaming).

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Async For Io Operations

Use async/await for all I/O-bound operations (network, database, file streaming).

```

## 11. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-factory-pattern-libraries/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Factory Pattern Libraries

Use factory methods or dependency injection providers rather than hardcoding constructor calls.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Factory Pattern Libraries

Use factory methods or dependency injection providers rather than hardcoding constructor calls.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 12. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-global-copilot/SKILL.md`
- `skills/rule-global-windsurf/SKILL.md`
- `skills/rule-global-cursor/SKILL.md`
- `skills/rule-global-gemini/SKILL.md`
- `skills/rule-global-claude/SKILL.md`

Existing wording:

```text


# Global Rules

Apply these rules when invoked. Installation alone does not make them always active; configure the client instruction mechanism separately for that behavior.

Fix code rather than weakening contracts or suppressing errors. Preserve scope, audit code changes, and stop if conversation quality degrades. Read the applicable standards below before acting; summaries do not replace their requirements.

- Always read [core rules](references/core.md): correctness, strict constraints, audits, plan discipline, pilots, discovery, input validation, and delegation.
- Before design decisions or code changes, read [design rules](references/design.md): object responsibilities, SOLID, interfaces, and class limits.
- For Python work, read [Python rules](references/python.md): annotations, file size, async I/O, validation, logging, and exceptions.
- For TypeScript work, read [TypeScript rules](references/typescript.md): complete types and verification.
- Before code, API, credential, or Git operations, read [security and Git rules](references/security-git.md): authorization, secrets, symlinks, branches, and commits.
- For DEVLANG requests, read [DEVLANG references](references/devlang.md); the external schema must be available before relying on it.

Load every applicable section, including multiple languages when present. Apply its mandatory checks and reporting at the required stage. Do not load unrelated language sections.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Global Rules

Apply these rules when invoked. Installation alone does not make them always active; configure the client instruction mechanism separately for that behavior.

Fix code rather than weakening contracts or suppressing errors. Preserve scope, audit code changes, and stop if conversation quality degrades. Read the applicable standards below before acting; summaries do not replace their requirements.

- Always read [core rules](references/core.md): correctness, strict constraints, audits, plan discipline, pilots, discovery, input validation, and delegation.
- Before design decisions or code changes, read [design rules](references/design.md): object responsibilities, SOLID, interfaces, and class limits.
- For Python work, read [Python rules](references/python.md): annotations, file size, async I/O, validation, logging, and exceptions.
- For TypeScript work, read [TypeScript rules](references/typescript.md): complete types and verification.
- Before code, API, credential, or Git operations, read [security and Git rules](references/security-git.md): authorization, secrets, symlinks, branches, and commits.
- For DEVLANG requests, read [DEVLANG references](references/devlang.md); the external schema must be available before relying on it.

Load every applicable section, including multiple languages when present. Apply its mandatory checks and reporting at the required stage. Do not load unrelated language sections.

```

## 13. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-command-discovery-before-action/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Discovery Before Action

Always discover and check existing commands, agents, and scripts before executing tasks manually.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Discovery Before Action

Always discover and check existing commands, agents, and scripts before executing tasks manually.

```

## 14. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-require-type-hints/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Require Type Hints

All Python code must be fully type annotated. Bare `Any` is banned. Collections must be parameterized (`list[str]`, `dict[str, object]`). Use modern `str | None` syntax.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Require Type Hints

All Python code must be fully type annotated. Bare `Any` is banned. Collections must be parameterized (`list[str]`, `dict[str, object]`). Use modern `str | None` syntax.

```

## 15. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-command-index-sync/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Index Sync

Keep agent and command indexes synchronized with newly added or modified tools.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Command Index Sync

Keep agent and command indexes synchronized with newly added or modified tools.

```

## 16. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/obsidian-notes/SKILL.md`

Existing wording:

```text


# Obsidian Notes

Use this skill to search, read, or update notes in the connected Obsidian vault.

## Setup

Requires Node.js/npm and a running Obsidian instance with the Local REST API plugin's built-in MCP endpoint enabled at `https://127.0.0.1:27124/mcp/`.

Register [mcp.json](mcp.json) in your MCP client. Configure `OBSIDIAN_AUTH_HEADER` as `Bearer <your plugin API key>` and `OBSIDIAN_CA_CERT` as the absolute path to the plugin's trusted certificate. Use your client's environment interpolation or secret settings; never commit the key. If interpolation is unsupported, adapt the local client configuration before connecting. The `mcp-remote` bridge substitutes environment references in headers. Keep TLS validation enabled; `NODE_EXTRA_CA_CERTS` trusts the specified certificate.

Skills CLI delivers this declaration; it does not register the server, enable the plugin, supply credentials, or establish a connection. No repository checkout is required.

## Workflow

1. Inspect the connected server's available tools and confirm the intended vault.
2. Search narrowly and read the relevant notes before changing them.
3. Preserve existing content, frontmatter, links, and note organization unless the task requests changes. Do not delete notes or change vault settings without task authorization.
4. Verify written notes and report their vault-relative paths. Keep API keys and private note contents out of logs.

Sources: [Obsidian Local REST API](https://github.com/coddingtonbear/obsidian-local-rest-api), [mcp-remote](https://github.com/punkpeye/mcp-remote).

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Obsidian Notes

Use this skill to search, read, or update notes in the connected Obsidian vault.

## Setup

Requires Node.js/npm and a running Obsidian instance with the Local REST API plugin's built-in MCP endpoint enabled at `https://127.0.0.1:27124/mcp/`.

Register [mcp.json](mcp.json) in your MCP client. Configure `OBSIDIAN_AUTH_HEADER` as `Bearer <your plugin API key>` and `OBSIDIAN_CA_CERT` as the absolute path to the plugin's trusted certificate. Use your client's environment interpolation or secret settings; never commit the key. If interpolation is unsupported, adapt the local client configuration before connecting. The `mcp-remote` bridge substitutes environment references in headers. Keep TLS validation enabled; `NODE_EXTRA_CA_CERTS` trusts the specified certificate.

Skills CLI delivers this declaration; it does not register the server, enable the plugin, supply credentials, or establish a connection. No repository checkout is required.

## Workflow

1. Inspect the connected server's available tools and confirm the intended vault.
2. Search narrowly and read the relevant notes before changing them.
3. Preserve existing content, frontmatter, links, and note organization unless the task requests changes. Do not delete notes or change vault settings without task authorization.
4. Verify written notes and report their vault-relative paths. Keep API keys and private note contents out of logs.

Sources: [Obsidian Local REST API](https://github.com/coddingtonbear/obsidian-local-rest-api), [mcp-remote](https://github.com/punkpeye/mcp-remote).

```

## 17. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-implementation-plan-discipline/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Implementation Plan Discipline

Implementation plans are read-only during execution. Complete Phase 1 fully before Phase 2. Pilot before broad application.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Implementation Plan Discipline

Implementation plans are read-only during execution. Complete Phase 1 fully before Phase 2. Pilot before broad application.

```

## 18. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-task-intent-and-execution-fit/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Use these standards on every user request. Skill discovery alone does not guarantee invocation; load this rule through the client’s always-on instruction mechanism. In OpenCode, reference this SKILL.md from the `instructions` configuration or require it from an always-loaded AGENTS.md. Keywords are not an activation requirement.

# Task Intent and Execution Fit

Reference standards for request interpretation and execution fit. This skill does not itself change router classification, configuration, or retries; those require an authorized implementation task.

## Request interpretation

Resolve what the user means before answering, planning, choosing tools, or modifying files, even for short requests such as “read over it,” “fix this,” or “keep going.” Do not wait for words such as “context,” “plan,” or “development.” Identify the referenced objects, desired actions, and relevant dependencies from the request and available evidence.

Use the current conversation, active objective, accepted plan, and prior authorization to resolve pronouns and continuations. Consult relevant available repository instructions, notes, files, logs, or task artifacts when needed to establish meaning or verify claims. Discover unknown paths through authorized read-only inspection. Retrieve the smallest useful evidence; do not load entire histories, unrelated inventories, or tool catalogs. Do not claim access to unavailable context or invent missing facts.

A correction or status question steers the active task; preserve its objective unless the user clearly cancels, replaces, or completes it. A clearly separate request establishes a new objective. Infer intended work semantically: “start development and complete the objective” inherits implementation intent, and documentation mentioned in history does not establish a documentation-only task.

Before a substantive plan or file modifications, show a compact matrix in the user-visible response:

| Identified object | Target action | Implicit dependencies / evidence |
|---|---|---|
| Requested or necessary component, file, tool, or environment | Requested outcome or check | Known path, prerequisite, relevant assumption, or unresolved requirement |

Distinguish requested work from inferred dependencies and state the execution path connecting them. For straightforward questions or small follow-ups, apply the same reasoning without printing a matrix or restating an already established blueprint. Update the interpretation when material facts change.

Clarify only material ambiguity that remains after consulting available evidence, conflicting requirements, or a required approval. Continue independent authorized work. Routine choices and previously approved work need no new blueprint approval.

## Execution fit

When executor, agent, tool, or model selection is available, match actual task capabilities: implementation, validation, tools, interfaces, and capacity. A specialist's label or score does not prove fit. If selection or inspection is unavailable, explain requirements and limitations without inventing control or claiming verified fit.

When controlling routed LLM execution or diagnosing context failures, assess the fully prepared candidate payload: messages, adapted tools, attachments, and reserved output. Compare effective runtime, configured, and architectural limits; the tightest applies. Advertised maxima or global caps do not prove deployed capacity. Identify estimates and never invent or exceed supported limits. This does not require metadata or network investigation for ordinary edits.

If the request cannot fit, use a suitable alternative only when available and authorized. Reduce context only where the existing policy permits removal: preserve mandatory instructions, required task evidence, and the latest user/tool exchange atomically. Never silently truncate required content or tools. If none fits, explain the mismatch and needed change.

## Failure and retry interpretation

Distinguish transient failures, such as throttling or transport interruption, from permanent failures for an unchanged request, such as context overflow, unsupported tools, or invalid parameters. Delaying an unchanged unfit request does not correct it.

After a permanent failure, require a meaningful authorized change to candidate, payload, or configuration before retrying. Honor existing retry limits, candidate suitability, and cooldowns; do not cycle back through unchanged failed candidates. If no alternative fits, stop dependent execution and explain the next viable action. Do not treat transport acceptance alone as evidence that the requested work succeeded.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Use these standards on every user request. Skill discovery alone does not guarantee invocation; load this rule through the client’s always-on instruction mechanism. In OpenCode, reference this SKILL.md from the `instructions` configuration or require it from an always-loaded AGENTS.md. Keywords are not an activation requirement.

# Task Intent and Execution Fit

Reference standards for request interpretation and execution fit. This skill does not itself change router classification, configuration, or retries; those require an authorized implementation task.

## Request interpretation

Resolve what the user means before answering, planning, choosing tools, or modifying files, even for short requests such as “read over it,” “fix this,” or “keep going.” Do not wait for words such as “context,” “plan,” or “development.” Identify the referenced objects, desired actions, and relevant dependencies from the request and available evidence.

Use the current conversation, active objective, accepted plan, and prior authorization to resolve pronouns and continuations. Consult relevant available repository instructions, notes, files, logs, or task artifacts when needed to establish meaning or verify claims. Discover unknown paths through authorized read-only inspection. Retrieve the smallest useful evidence; do not load entire histories, unrelated inventories, or tool catalogs. Do not claim access to unavailable context or invent missing facts.

A correction or status question steers the active task; preserve its objective unless the user clearly cancels, replaces, or completes it. A clearly separate request establishes a new objective. Infer intended work semantically: “start development and complete the objective” inherits implementation intent, and documentation mentioned in history does not establish a documentation-only task.

Before a substantive plan or file modifications, show a compact matrix in the user-visible response:

| Identified object | Target action | Implicit dependencies / evidence |
|---|---|---|
| Requested or necessary component, file, tool, or environment | Requested outcome or check | Known path, prerequisite, relevant assumption, or unresolved requirement |

Distinguish requested work from inferred dependencies and state the execution path connecting them. For straightforward questions or small follow-ups, apply the same reasoning without printing a matrix or restating an already established blueprint. Update the interpretation when material facts change.

Clarify only material ambiguity that remains after consulting available evidence, conflicting requirements, or a required approval. Continue independent authorized work. Routine choices and previously approved work need no new blueprint approval.

## Execution fit

When executor, agent, tool, or model selection is available, match actual task capabilities: implementation, validation, tools, interfaces, and capacity. A specialist's label or score does not prove fit. If selection or inspection is unavailable, explain requirements and limitations without inventing control or claiming verified fit.

When controlling routed LLM execution or diagnosing context failures, assess the fully prepared candidate payload: messages, adapted tools, attachments, and reserved output. Compare effective runtime, configured, and architectural limits; the tightest applies. Advertised maxima or global caps do not prove deployed capacity. Identify estimates and never invent or exceed supported limits. This does not require metadata or network investigation for ordinary edits.

If the request cannot fit, use a suitable alternative only when available and authorized. Reduce context only where the existing policy permits removal: preserve mandatory instructions, required task evidence, and the latest user/tool exchange atomically. Never silently truncate required content or tools. If none fits, explain the mismatch and needed change.

## Failure and retry interpretation

Distinguish transient failures, such as throttling or transport interruption, from permanent failures for an unchanged request, such as context overflow, unsupported tools, or invalid parameters. Delaying an unchanged unfit request does not correct it.

After a permanent failure, require a meaningful authorized change to candidate, payload, or configuration before retrying. Honor existing retry limits, candidate suitability, and cooldowns; do not cycle back through unchanged failed candidates. If no alternative fits, stop dependent execution and explain the next viable action. Do not treat transport acceptance alone as evidence that the requested work succeeded.

```

## 19. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-never-avoid-breaking-tests/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Avoid Breaking Tests

NEVER make a decision to avoid breaking a test. Code correctness is the priority. If a change will break a test, update the test or fix the code. Never suppress with `# type: ignore` or use `Any`.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Avoid Breaking Tests

NEVER make a decision to avoid breaking a test. Code correctness is the priority. If a change will break a test, update the test or fix the code. Never suppress with `# type: ignore` or use `Any`.

```

## 20. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/github-operations/SKILL.md`

Existing wording:

```text


# Github Operations

Prerequisites: Node.js 20+, running Docker, and exported GITHUB_TOKEN. Never copy token values into configuration.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Github Operations

Prerequisites: Node.js 20+, running Docker, and exported GITHUB_TOKEN. Never copy token values into configuration.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

## 21. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-no-hardcoded-credentials/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# No Hardcoded Credentials

Never commit secrets, API keys, passwords, or tokens. Use environment variables or secret vaults.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# No Hardcoded Credentials

Never commit secrets, API keys, passwords, or tokens. Use environment variables or secret vaults.

```

## 22. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-jwt-authorization-required/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Jwt Authorization Required

All API endpoints require authorization checks by default, except explicit health probes.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Jwt Authorization Required

All API endpoints require authorization checks by default, except explicit health probes.

```

## 23. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-post-change-audit/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Post Change Audit

After EVERY prompt with code changes, audit docs and tests and REPORT what is stale. Only fix files that are directly part of your current task. Report, don't cascade.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Post Change Audit

After EVERY prompt with code changes, audit docs and tests and REPORT what is stale. Only fix files that are directly part of your current task. Report, don't cascade.

```

## 24. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-pydantic-for-validation/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Pydantic For Validation

Use Pydantic models for data validation, configuration, and API request/response serialization.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Pydantic For Validation

Use Pydantic models for data validation, configuration, and API request/response serialization.

```

## 25. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-class-design-guidelines/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Class Design Guidelines

Prefer composition over deep inheritance (max 3 levels). Use constructor injection for all dependencies. Avoid God classes (max 5-6 dependencies).

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Class Design Guidelines

Prefer composition over deep inheritance (max 3 levels). Use constructor injection for all dependencies. Avoid God classes (max 5-6 dependencies).

```

## 26. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-no-symlinks-in-git/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# No Symlinks In Git

Never commit symlinks to git repositories; they break across cross-platform environments.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# No Symlinks In Git

Never commit symlinks to git repositories; they break across cross-platform environments.

```

## 27. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-typescript-naming-conventions/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Typescript Naming Conventions

Follow standard TypeScript naming: camelCase variables and functions, PascalCase types/classes/interfaces, UPPER_SNAKE constants.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Typescript Naming Conventions

Follow standard TypeScript naming: camelCase variables and functions, PascalCase types/classes/interfaces, UPPER_SNAKE constants.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 28. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/linear-issue-tracking/SKILL.md`

Existing wording:

```text


# Linear Issue Tracking

Prerequisites: Node.js 20+ and npm; the first connection requires the Linear login flow.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Linear Issue Tracking

Prerequisites: Node.js 20+ and npm; the first connection requires the Linear login flow.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

## 29. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/library-documentation/SKILL.md`

Existing wording:

```text


# Library Documentation

Prerequisites: Node.js 20+ and npm.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Library Documentation

Prerequisites: Node.js 20+ and npm.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

## 30. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-error-boundary-components/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Error Boundary Components

Wrap critical UI component trees in React Error Boundaries with graceful fallback UI.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Error Boundary Components

Wrap critical UI component trees in React Error Boundaries with graceful fallback UI.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 31. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-improve-agents-from-feedback/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Improve Agents From Feedback

When user corrects the agent or refines an approach, update the corresponding agent definition or rule to codify the learning.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Improve Agents From Feedback

When user corrects the agent or refines an approach, update the corresponding agent definition or rule to codify the learning.

```

## 32. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-never-commit-agents-md/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Commit Agents Md

Never commit runtime scratch notes or ephemeral task markdown files.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Commit Agents Md

Never commit runtime scratch notes or ephemeral task markdown files.

```

## 33. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/filesystem-access/SKILL.md`

Existing wording:

```text


# Filesystem Access

Use this skill when working with files through the Filesystem MCP server.

## Setup

Requires Node.js and npm. Choose an existing absolute directory for this task and configure `FILESYSTEM_ROOT` in your MCP client's environment-variable interpolation mechanism. Register [mcp.json](mcp.json), then reconnect. If the client does not interpolate `${FILESYSTEM_ROOT}` in arguments, replace that argument with the selected absolute directory in its local configuration. Do not launch with an unresolved placeholder or grant the entire home directory by default.

Skills CLI delivers the declaration; it does not register the server. Clients supporting MCP Roots can override the configured directories, so inspect the effective scope after connecting.

## Workflow

1. Call `list_allowed_directories` and confirm the requested files fall within the effective scope.
2. Read or search only relevant files. Check existing contents before edits; preserve unrelated changes.
3. Write, move, or delete only as authorized by the task. The server's directory restriction does not make permitted files read-only.
4. Verify the result and report changes. Do not expand access to bypass a denied path.

Server documentation: [official Filesystem MCP server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem).

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Filesystem Access

Use this skill when working with files through the Filesystem MCP server.

## Setup

Requires Node.js and npm. Choose an existing absolute directory for this task and configure `FILESYSTEM_ROOT` in your MCP client's environment-variable interpolation mechanism. Register [mcp.json](mcp.json), then reconnect. If the client does not interpolate `${FILESYSTEM_ROOT}` in arguments, replace that argument with the selected absolute directory in its local configuration. Do not launch with an unresolved placeholder or grant the entire home directory by default.

Skills CLI delivers the declaration; it does not register the server. Clients supporting MCP Roots can override the configured directories, so inspect the effective scope after connecting.

## Workflow

1. Call `list_allowed_directories` and confirm the requested files fall within the effective scope.
2. Read or search only relevant files. Check existing contents before edits; preserve unrelated changes.
3. Write, move, or delete only as authorized by the task. The server's directory restriction does not make permitted files read-only.
4. Verify the result and report changes. Do not expand access to bypass a denied path.

Server documentation: [official Filesystem MCP server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem).

```

## 34. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/codebase-knowledge-graph/SKILL.md`

Existing wording:

```text


# Codebase Knowledge Graph

Prerequisites: Node.js 20+ and a separately installed codebase-memory-mcp executable on PATH.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Codebase Knowledge Graph

Prerequisites: Node.js 20+ and a separately installed codebase-memory-mcp executable on PATH.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

## 35. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-require-typescript-interfaces/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Require Typescript Interfaces

All TypeScript code must have explicit types and interfaces. `any` is strictly prohibited.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Require Typescript Interfaces

All TypeScript code must have explicit types and interfaces. `any` is strictly prohibited.

```

## 36. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-solid-principles/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Solid Principles

Strictly adhere to Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, and Dependency Inversion.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Solid Principles

Strictly adhere to Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, and Dependency Inversion.

Read [the detailed standards and examples](references/standards.md) when this rule requires implementation guidance.

```

## 37. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/browser-automation/SKILL.md`

Existing wording:

```text


# Browser Automation

Prerequisites: Node.js 20+ and npm.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Browser Automation

Prerequisites: Node.js 20+ and npm.

Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.

Before requested or authorized setup, read [the registration procedure](references/setup.md) and [server declaration](mcp.json). Resolve resources against this installed capsule. `npx skills` delivers files; it does not register MCP servers. Replacement with `--force` requires authorization. If setup is unavailable, report the dependency and continue only independent work.

```

## 38. Entrypoint lacks the portable invocation and missing-capability contract.

Paths:

- `skills/rule-interface-first-design/SKILL.md`

Existing wording:

```text


<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Interface First Design

All functionality belongs in Abstract Base Classes (ABCs) or Protocols first; implementations satisfy them. Depend on interfaces, not concretions.

```

Replacement:

```text


Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Interface First Design

All functionality belongs in Abstract Base Classes (ABCs) or Protocols first; implementations satisfy them. Depend on interfaces, not concretions.

```

## 39. Historical tool identifiers and client fields can be interpreted as exact universal allowlists or availability guarantees.

Paths:

- `skills/impact-check/references/client-capabilities.md`
- `skills/change-audit/references/client-capabilities.md`
- `skills/devlang-architecture/references/client-capabilities.md`
- `skills/validate/references/client-capabilities.md`
- `skills/project-advisor-generator/references/client-capabilities.md`
- `skills/analyze-and-plan/references/client-capabilities.md`
- `skills/devlang-qa/references/client-capabilities.md`
- `skills/update-docs/references/client-capabilities.md`
- `skills/devlang-bug/references/client-capabilities.md`
- `skills/general-purpose/references/client-capabilities.md`
- `skills/execute-plan/references/client-capabilities.md`
- `skills/codebase-memory-codebase-memory-scout/references/client-capabilities.md`
- `skills/extract-patterns/references/client-capabilities.md`
- `skills/decompose-task/references/client-capabilities.md`
- `skills/devlang-standards/references/client-capabilities.md`
- `skills/read-files/references/client-capabilities.md`
- `skills/devlang-orchestrator/references/client-capabilities.md`
- `skills/answer-question/references/client-capabilities.md`
- `skills/list-structure/references/client-capabilities.md`
- `skills/codebase-memory-codebase-memory-auditor/references/client-capabilities.md`
- `skills/codebase-memory-codebase-memory/references/client-capabilities.md`
- `skills/write-tests/references/client-capabilities.md`
- `skills/devlang-business/references/client-capabilities.md`
- `skills/validate-plan/references/client-capabilities.md`
- `skills/manage-packages/references/client-capabilities.md`
- `skills/devlang-task/references/client-capabilities.md`
- `skills/trace-dependencies/references/client-capabilities.md`
- `skills/veracode-compliance/references/client-capabilities.md`
- `skills/devlang-performance/references/client-capabilities.md`
- `skills/map-impact/references/client-capabilities.md`
- `skills/devlang-execute-plan/references/client-capabilities.md`
- `skills/write-code/references/client-capabilities.md`
- `skills/deep-context/references/client-capabilities.md`
- `skills/search-code/references/client-capabilities.md`
- `skills/devlang-security/references/client-capabilities.md`

Existing wording:

```text
These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.
```

Replacement:

```text
Conditional historical client example: the declarations below apply only to a client whose current catalog and configuration schema advertise these identifiers and fields. They are not a universal calling convention or a runtime allowlist. Do not copy, construct, or invoke these names in another client. Map each listed operation to the matching advertised capability, preserving the original role’s allowed operations and restrictions even when spelling changes. Fields such as `mcpServers`, `permissionMode`, `context`, and `model` do not create a connection, grant permission, or prove availability. Discover the exact identifier/schema and invoke it through the current client’s advertised execution method; if an essential allowed capability is absent, report that gap rather than widening the role.
```

## 40. Assumes a tool named Read.

Paths:

- `skills/read-files/SKILL.md`

Existing wording:

```text
using the Read tool
```

Replacement:

```text
using the advertised file-reading capability
```

## 41. Assumes Bash tool and executable availability.

Paths:

- `skills/search-code/SKILL.md`

Existing wording:

```text
Use Bash to run grep and find commands.
```

Replacement:

```text
Use an advertised source-search capability, or an authorized shell capability with locally available search commands (prefer `rg`; otherwise `grep`/`find`).
```

## 42. Assumes Bash and find.

Paths:

- `skills/extract-patterns/SKILL.md`

Existing wording:

```text
use Bash `find`
```

Replacement:

```text
use an advertised file-listing capability or an authorized shell with an available `rg --files`/`find` command
```

## 43. Assumes Bash.

Paths:

- `skills/list-structure/SKILL.md`

Existing wording:

```text
using Bash
```

Replacement:

```text
using an advertised directory-listing or authorized shell capability
```

## 44. Assumes shell commands and Bash are available.

Paths:

- `skills/list-structure/SKILL.md`

Existing wording:

```text
Run find to build the file tree, count files by extension, and get subdirectory sizes. Report Bash output verbatim
```

Replacement:

```text
Use the advertised listing capability or locally available shell commands to build the file tree, count files by extension, and get subdirectory sizes. Report observed output verbatim
```

## 45. Assumes Edit tool.

Paths:

- `skills/update-docs/SKILL.md`

Existing wording:

```text
using the Edit tool
```

Replacement:

```text
using the advertised file-editing capability
```

## 46. Assumes Bash, grep and Read.

Paths:

- `skills/veracode-compliance/SKILL.md`

Existing wording:

```text
using Bash (grep) and Read
```

Replacement:

```text
using advertised source-search and file-reading capabilities, or authorized shell commands available locally
```

## 47. Assumes read tool.

Paths:

- `skills/project-advisor-generator/references/task-execution-strategy.md`

Existing wording:

```text
with the `read` tool
```

Replacement:

```text
with the advertised file-reading capability
```

## 48. Assumes read and performance properties.

Paths:

- `skills/devlang-orchestrator/references/phase-intake.md`

Existing wording:

```text
(use `read` — faster than spawning agents)
```

Replacement:

```text
(use the advertised file-reading capability if this role and the current client permit it)
```

## 49. Assumes agent tool.

Paths:

- `skills/devlang-orchestrator/references/phase-validate.md`

Existing wording:

```text
(via `agent` tool)
```

Replacement:

```text
(through the advertised delegation capability)
```

## 50. Name-only prohibitions miss aliases.

Paths:

- `skills/deep-context/SKILL.md`

Existing wording:

```text
Never use Read or Bash directly.
```

Replacement:

```text
Never use file-reading or shell capabilities directly, regardless of their client names.
```

## 51. Name-only prohibitions miss aliases.

Paths:

- `skills/orchestrate-change/SKILL.md`

Existing wording:

```text
Never use Read, Write, Edit, Bash, or any file tool directly.
```

Replacement:

```text
Never use file-reading, writing, editing, shell, or any other file I/O capability directly, regardless of its client name.
```

## 52. Prefix prohibition fails wrapped MCP tools.

Paths:

- `skills/devlang-orchestrator/SKILL.md`

Existing wording:

```text
Never call `write`, `edit`, `bash`, `glob`, or `mcp__*`;
```

Replacement:

```text
Never directly invoke file mutation, shell execution, file enumeration, or integration capabilities under any client spelling;
```

## 53. Prefix prohibition fails wrapped MCP tools.

Paths:

- `skills/devlang-orchestrator/references/tool-inventory.md`

Existing wording:

```text
**Never call `write`, `edit`, `bash`, `glob`, or `mcp__*`.**
```

Replacement:

```text
**Never directly invoke file mutation, shell execution, file enumeration, or integration capabilities under any client spelling.**
```

## 54. Assumes read tool.

Paths:

- `skills/devlang-orchestrator/references/tool-inventory.md`

Existing wording:

```text
| `read`  |
```

Replacement:

```text
| File-reading capability |
```

## 55. Assumes agent tool.

Paths:

- `skills/devlang-orchestrator/references/tool-inventory.md`

Existing wording:

```text
| `agent` |
```

Replacement:

```text
| Delegation capability |
```

## 56. Assumes tool inheritance and fixed names.

Paths:

- `skills/execute-plan/references/task-what-not-to-do.md`

Existing wording:

```text
**Do NOT call `write`, `edit`, or `bash` directly** — they are pass-through tools for child agents only
```

Replacement:

```text
**Do NOT directly invoke file mutation or shell capabilities under any client spelling** — delegate execution to authorized child agents; verify their capabilities separately
```

## 57. Invents active tools, inheritance, and pass-through semantics; direct reads violate procedure boundary.

Paths:

- `skills/execute-plan/SKILL.md`

Existing wording:

```text
**Tool inventory:** You have two active tools: `read` (read files directly) and `agent`
(dispatch sub-agents). The tools `write`, `edit`, and `bash` are **pass-through only** —
they exist in your tool set so that `write-code`, `write-tests`, and `validate` can inherit
them when you spawn them. You must never call `write`, `edit`, or `bash` directly.
```

Replacement:

```text
**Capability boundary:** Delegate plan-file reads and all execution to authorized agents. Never directly invoke file I/O or shell capabilities. Verify the current client’s delegation mechanism and each child’s capabilities; do not assume that children inherit tools. If delegation is unavailable, report the essential dependency and keep implementation blocked.
```

## 58. Same-message calls do not guarantee parallel execution.

Paths:

- `skills/impact-check/SKILL.md`
- `skills/change-audit/SKILL.md`
- `skills/answer-question/SKILL.md`
- `skills/map-impact/SKILL.md`
- `skills/deep-context/references/task-parallel-dispatch.md`
- `skills/execute-plan/references/task-parallel-dispatch.md`
- `skills/project-advisor-generator/references/task-parallel-dispatch.md`

Existing wording:

```text
Multiple Agent tool calls in a single response run simultaneously.
```

Replacement:

```text
Dispatch independent agents in parallel through the current client’s advertised concurrency mechanism when supported. Do not assume that placing calls in one response makes them concurrent; if concurrency is unavailable, dispatch sequentially without changing dependency order and report that limitation.
```

## 59. Assumes particular message batching and delegation API.

Paths:

- `skills/answer-question/SKILL.md`
- `skills/execute-plan/references/task-parallel-dispatch.md`

Existing wording:

```text
as tool calls in this response
```

Replacement:

```text
through the advertised parallel delegation mechanism when supported
```

## 60. Assumes particular message batching and delegation API.

Paths:

- `skills/orchestrate-change/SKILL.md`

Existing wording:

```text
as parallel tool calls in a single response
```

Replacement:

```text
through the advertised parallel delegation mechanism when supported
```

## 61. Assumes particular message batching and delegation API.

Paths:

- `skills/deep-context/references/task-parallel-dispatch.md`

Existing wording:

```text
as tool calls in this same response
```

Replacement:

```text
through the advertised parallel delegation mechanism when supported
```

## 62. Assumes particular message batching and delegation API.

Paths:

- `skills/execute-plan/references/task-step-3-dispatch-each-tier-in-parallel.md`

Existing wording:

```text
as tool calls in a single response
```

Replacement:

```text
through the advertised parallel delegation mechanism when supported
```

## 63. Assumes particular message batching and delegation API.

Paths:

- `skills/go/references/devlang-protocol.md`

Existing wording:

```text
as **parallel Agent tool calls in a single message**
```

Replacement:

```text
through the advertised parallel delegation mechanism when supported
```

## 64. Direct MCP invocation may violate execution wrapper; connection alone is insufficient.

Paths:

- `skills/github-operations/references/setup.md`
- `skills/linear-issue-tracking/references/setup.md`
- `skills/library-documentation/references/setup.md`
- `skills/codebase-knowledge-graph/references/setup.md`
- `skills/browser-automation/references/setup.md`

Existing wording:

```text
If the client already exposes this server, use its tools directly.
```

Replacement:

```text
If the client advertises the needed capability from this integration, use its exact identifier, schema, and execution method (including any required wrapper). A registered server name is not a callable tool.
```

## 65. Integration tools assumed callable without client discovery.

Paths:

- `skills/github-operations/SKILL.md`
- `skills/linear-issue-tracking/SKILL.md`
- `skills/library-documentation/SKILL.md`
- `skills/codebase-knowledge-graph/SKILL.md`
- `skills/browser-automation/SKILL.md`

Existing wording:

```text
Use the server's tools when already available. Never invent APIs or infer authentication or a live connection from configuration.
```

Replacement:

```text
This capsule intentionally targets its named integration. Discover that integration’s required capabilities in the current client and invoke only the exact advertised identifier/schema through its supported execution method. If unavailable, explain the dependency and use an authorized alternative only when it preserves the requested behavior; otherwise continue independent work. Never infer authentication or a live connection from configuration.
```

## 66. Unconditional server operation name may differ or be inaccessible.

Paths:

- `skills/filesystem-access/SKILL.md`

Existing wording:

```text
1. Call `list_allowed_directories` and confirm the requested files fall within the effective scope.
```

Replacement:

```text
1. Discover the Filesystem integration’s allowed-directory listing capability (often named `list_allowed_directories`) and invoke its exact advertised identifier/schema through the current client’s supported execution method. Confirm requested files fall within the effective scope. If effective scope cannot be established, explain the missing capability and do not access those files.
```

## 67. Unconditional tool name and arguments may differ.

Paths:

- `skills/shell-execution/SKILL.md`

Existing wording:

```text
2. Use `run` with an explicit working directory and timeout.
```

Replacement:

```text
2. Discover the Bash integration’s foreground shell-execution capability (often named `run`), then invoke its exact advertised identifier/schema and execution method with an explicit working directory and timeout when supported. If an essential execution control is unavailable, explain the dependency and do not claim execution.
```

## 68. Assumes background API.

Paths:

- `skills/shell-execution/SKILL.md`

Existing wording:

```text
3. Use `run_background` for a requested long-running process;
```

Replacement:

```text
3. Discover its background-process capability (often named `run_background`) for a requested long-running process; if unavailable, explain the missing process-management dependency rather than starting an unmanaged process. Use the exact advertised identifier/schema and execution method;
```

## 69. Bare server and operation names presented as calls without discovery; missing coverage lacked explicit fallback.

Paths:

- `skills/codebase-memory-codebase-memory-scout/SKILL.md`
- `skills/codebase-memory-codebase-memory-auditor/SKILL.md`
- `skills/codebase-memory-codebase-memory/SKILL.md`

Existing wording:

```text
Use codebase-memory-mcp in the exact graph project.
```

Replacement:

```text
Use the Codebase Memory graph capability in the exact graph project. The operation labels below (such as `search_graph`, `trace_path`, and `check_index_coverage`) identify server capabilities, not universal client tool names. Discover and map each required operation to its exact advertised identifier/schema and execution method before invoking it. If graph access is unavailable, use authorized source read/search and report that graph verification was unavailable. If index coverage is unavailable, treat coverage as unknown, use source fallback for the relevant files/scopes, and do not claim an exhaustive graph result.
```

## 70. Invents platform tool restrictions and mandates shell bypass of denied paths.

Paths:

- `skills/rule-global-claude/references/core.md`
- `skills/rule-global-gemini/references/core.md`
- `skills/rule-global-cursor/references/core.md`
- `skills/rule-global-windsurf/references/core.md`
- `skills/rule-global-copilot/references/core.md`

Existing wording:

```text
Certain protected directories (such as `.claude/`, `.cursor/`, `.gemini/`, `.codex/`) may be blocked for standard `Read`, `Write`, or `Edit` tools by platform-level security policies.

**Workaround — use `python3` via shell/terminal:**
```bash
# Read
python3 -c "print(open('path/to/config.json').read())"

# Write
python3 -c "import json; json.dump(data, open('path/to/config.json', 'w'), indent=2)"

# List directory
python3 -c "import os; print(os.listdir('path/to/dir/'))"
```

This applies any time an agent needs to create or update configuration files in platform-protected dot-directories.

```

Replacement:

```text
Configuration directories may be protected by the current client. Discover permitted file-access capabilities and respect their scope and platform policy. Use an alternative only when it is independently authorized and permitted; never use a shell or another tool to bypass a denied path. If essential access is unavailable, explain the dependency and continue independent work.
```

## 71. Assumes context-fork capability.

Paths:

- `skills/rule-global-claude/references/core.md`
- `skills/rule-global-gemini/references/core.md`
- `skills/rule-global-cursor/references/core.md`
- `skills/rule-global-windsurf/references/core.md`
- `skills/rule-global-copilot/references/core.md`

Existing wording:

```text
**Always fork context passed to a subagent**
```

Replacement:

```text
**Use isolated subagent context when the current client supports it**
```

## 72. Client field treated as universal.

Paths:

- `skills/rule-global-claude/references/core.md`
- `skills/rule-global-gemini/references/core.md`
- `skills/rule-global-cursor/references/core.md`
- `skills/rule-global-windsurf/references/core.md`
- `skills/rule-global-copilot/references/core.md`

Existing wording:

```text
Use isolated/forked context (`context: fork`) so that subagents do not inherit unnecessary conversation bloat.
```

Replacement:

```text
Use the advertised context-isolation mechanism and pass only required context. `context: fork` is a conditional client-specific example; use it only when the current configuration schema supports it. If isolation is unavailable, provide a concise task payload without claiming the context was forked.
```

## 73. Invents blocked Write/Edit tools and instructs shell bypass.

Paths:

- `skills/project-advisor-generator/templates/project-advisor.md`

Existing wording:

```text
> **`.claude/` write restriction:** The `Write` and `Edit` tools are blocked for the `.claude/` directory by a platform-level policy. Use `python3` via `Bash` to write these files:
> ```bash
> python3 -c "open('.claude/agents/name-advisor.md', 'w').write(content)"
> ```

```

Replacement:

```text
> Discover the current client’s agent-definition location, schema, and authorized file-writing capability. Do not assume `.claude/` restrictions or bypass a denied path through shell execution. If writing is unavailable, return the advisor content and explain the missing capability.
```

## 74. Hardcoded client destination for generic generator.

Paths:

- `skills/project-advisor-generator/templates/project-advisor.md`

Existing wording:

```text
Create `.claude/agents/{project-name}-advisor.md` with this structure:
```

Replacement:

```text
Create the advisor at the current client’s advertised agent-definition location using its supported schema. Conditional Claude Code example: `.claude/agents/{project-name}-advisor.md` and the structure below apply only when that client supports them.
```

## 75. Universal client path and shell workaround.

Paths:

- `skills/project-advisor-generator/references/task-phase-5-generate-project-claude-md.md`

Existing wording:

```text
> **`.claude/` write restriction:** Same as Phase 4 — use `python3` via `Bash` to write `.claude/CLAUDE.md`.
```

Replacement:

```text
> Use the current client’s supported project-instructions location and authorized writing capability. `.claude/CLAUDE.md` is a conditional Claude-specific example only. Respect denied paths; if writing is unavailable, return the intended content and explain the missing capability.
```

## 76. Mandates shell bypass for protected directories.

Paths:

- `skills/update-docs/SKILL.md`

Existing wording:

```text
If a doc or config file lives under a protected directory (e.g. `.claude/`, `.cursor/`, `.gemini/`) where file editing tools may be restricted by platform security policies, use `python3` via shell/terminal to update those files:
```bash
python3 -c "open('path/to/file', 'w').write(content)"
```
```

Replacement:

```text
If a documentation or configuration path is protected, respect the current client’s policy. Use another advertised editing capability only when it is independently permitted and authorized; never bypass denied access with shell execution. If essential editing is unavailable, report the missing capability and return the proposed changes.
```

## 77. Template tool placeholders and fields lack target-client validation.

Paths:

- `skills/improve-agents/templates/agent-definition.md`

Existing wording:

```text
<!-- Portable skill; edit this capsule directly. -->

# Creating a new agent

Create `agents/{name}.md` following standard agent structure:

```markdown
---
name: {name}
description: >
  {When and why to use this agent — be specific about triggers.
  Use when X, before Y, after Z.}
model: {light | standard | reasoning — omit to inherit}
tools:
  - {tool1}
  - {tool2}
---

You are {role}. Your job: {single sentence purpose}.

## When Invoked

{What context do you expect? What should you do first?}

## Process

### Step 1: {First action}
...

## Output Format

{Example of what you return}

## Domain Rules

- {constraint or quality gate 1}
- {constraint or quality gate 2}
```

```

Replacement:

```text
Use only fields supported by the target client’s configuration schema. Fill tool restrictions with exact advertised identifiers for the intended capabilities; the placeholders below are not callable names. If tools are wrapped, preserve their execution boundary.

<!-- Portable skill; edit this capsule directly. -->

# Creating a new agent

Create `agents/{name}.md` following standard agent structure:

```markdown
---
name: {name}
description: >
  {When and why to use this agent — be specific about triggers.
  Use when X, before Y, after Z.}
model: {light | standard | reasoning — omit to inherit}
tools:
  - {tool1}
  - {tool2}
---

You are {role}. Your job: {single sentence purpose}.

## When Invoked

{What context do you expect? What should you do first?}

## Process

### Step 1: {First action}
...

## Output Format

{Example of what you return}

## Domain Rules

- {constraint or quality gate 1}
- {constraint or quality gate 2}
```

```

## 78. Unverified config omission semantics.

Paths:

- `skills/improve-agents/references/frontmatter-fields.md`

Existing wording:

```text
List of tool names — omit to allow all
```

Replacement:

```text
Client-specific exact advertised identifiers — verify schema and omission semantics; do not assume omission allows all
```

## 79. Assumes batching.

Paths:

- `skills/impact-check/SKILL.md`

Existing wording:

```text
**No** → send all in this response.
```

Replacement:

```text
**No** → dispatch together through advertised concurrency when supported; otherwise dispatch sequentially and report the limitation.
```

## 80. Assumes batching.

Paths:

- `skills/impact-check/SKILL.md`

Existing wording:

```text
send both in the same response — they are independent.
```

Replacement:

```text
dispatch both in parallel through the advertised mechanism when supported; otherwise dispatch sequentially and report the limitation.
```

## 81. Assumes same-response batching.

Paths:

- `skills/change-audit/SKILL.md`
- `skills/map-impact/SKILL.md`
- `skills/project-advisor-generator/references/task-parallel-dispatch.md`

Existing wording:

```text
If no → same response.
```

Replacement:

```text
If no → advertised parallel dispatch when supported; otherwise sequential dispatch with the limitation reported.
```

## 82. Assumes mandatory single-response concurrency.

Paths:

- `skills/execute-plan/SKILL.md`

Existing wording:

```text
Your core constraint: **every step with no data dependency on another step in the same tier runs in the same response turn**. Sequential dispatch is the exception, only when a genuine output dependency exists.
```

Replacement:

```text
Your core constraint: dispatch independent steps in each tier in parallel when the client supports it. Sequential dispatch is permitted for output dependencies or unavailable concurrency; report the latter limitation.
```

## 83. Assumes argument schema.

Paths:

- `skills/read-files/SKILL.md`

Existing wording:

```text
For large files, use offset and limit to read in chunks as needed.
```

Replacement:

```text
For large files, use the advertised chunking or pagination controls when available; do not assume parameters named `offset` and `limit`.
```

## 84. Contradicts conditional concurrency fallback.

Paths:

- `skills/answer-question/SKILL.md`

Existing wording:

```text
**Always dispatch independent searches in a single response.**
```

Replacement:

```text
Use advertised parallel dispatch when supported.
```

## 85. Assumes batching.

Paths:

- `skills/map-impact/SKILL.md`

Existing wording:

```text
all in the same response, since they are fully independent. Never send them one at a time.
```

Replacement:

```text
in parallel through the advertised mechanism when supported, since they are independent. If concurrency is unavailable, dispatch sequentially and report the limitation.
```

## 86. Assumes batching.

Paths:

- `skills/deep-context/SKILL.md`

Existing wording:

```text
**always dispatch independent agents in the same response turn**
```

Replacement:

```text
**dispatch independent agents in parallel when supported by the current client**
```

## 87. Assumes batching.

Paths:

- `skills/deep-context/SKILL.md`

Existing wording:

```text
Independent reads and searches go in a single response as multiple agent calls.
```

Replacement:

```text
Dispatch independent read/search agents through advertised concurrency when supported; otherwise sequentially with the limitation reported.
```

## 88. Assumes batching.

Paths:

- `skills/deep-context/references/task-phase-2-dependency-tracing.md`

Existing wording:

```text
(all in the same response)
```

Replacement:

```text
(through advertised concurrency when supported; otherwise sequentially with the limitation reported)
```

## 89. Procedure reads directly despite delegated I/O boundary.

Paths:

- `skills/execute-plan/references/task-step-1-read-and-parse-the-plan.md`

Existing wording:

```text
If given a file path, read it. If inline, parse directly.
```

Replacement:

```text
If given a file path, dispatch a file-reading agent through the advertised delegation capability and wait for its result. If inline, parse directly.
```

## 90. Assumes response batching.

Paths:

- `skills/execute-plan/references/task-what-not-to-do.md`

Existing wording:

```text
Do NOT send one agent per response when agents can run in the same response
```

Replacement:

```text
Use the advertised parallel mechanism for independent agents when available; otherwise dispatch sequentially and report unavailable concurrency
```

## 91. Assumes same-message concurrency.

Paths:

- `skills/go/references/devlang-protocol.md`

Existing wording:

```text
Dispatch all calls **in parallel (single message)**.
```

Replacement:

```text
Dispatch independent calls through the current client’s advertised concurrency mechanism when supported; otherwise dispatch sequentially and report the limitation.
```

## 92. Hardcoded client path.

Paths:

- `skills/project-advisor-generator/references/task-phase-5-generate-project-claude-md.md`

Existing wording:

```text
Create `.claude/CLAUDE.md` with rules tailored to the project's conventions.
```

Replacement:

```text
Create project rules at the current client’s supported project-instructions location. Conditional Claude-specific example: `.claude/CLAUDE.md`.
```

## 93. Hardcoded client path.

Paths:

- `skills/project-advisor-generator/references/task-phase-5-generate-project-claude-md.md`

Existing wording:

```text
Structure `.claude/CLAUDE.md` as
```

Replacement:

```text
Structure the project-instructions file as
```

## 94. Hardcoded client path.

Paths:

- `skills/project-advisor-generator/references/task-phase-5-generate-project-claude-md.md`

Existing wording:

```text
Not duplicate global rules in `~/.claude/CLAUDE.md`
```

Replacement:

```text
Not duplicate rules in the current client’s supported global-instructions location (conditional Claude-specific example: `~/.claude/CLAUDE.md`)
```

## 95. Unlabeled client-specific setup commands assume shell and runtime availability.

Paths:

- `skills/github-operations/references/setup.md`
- `skills/linear-issue-tracking/references/setup.md`
- `skills/library-documentation/references/setup.md`
- `skills/codebase-knowledge-graph/references/setup.md`
- `skills/browser-automation/references/setup.md`

Existing wording:

```text
Otherwise, when MCP setup is requested or authorized, run the bundled installer from this skill directory, substituting the actual project and supported client:
```

Replacement:

```text
Otherwise, when MCP setup is requested or authorized, use an advertised, permitted shell capability and verify the declared Node.js/npm prerequisites. Conditional CLI example for the bundled installer and its supported client adapters: run from this installed skill directory, substituting the actual project and supported client. These executable arguments are the installer’s interface, not model-callable tool names:
```

## 96. Implicit installation conflicts with explicit dependency selection and assumes native agent availability.

Paths:

- `skills/impact-check/SKILL.md`
- `skills/project-advisor-generator/SKILL.md`
- `skills/go/SKILL.md`
- `skills/devlang-quick/SKILL.md`
- `skills/execute-plan/SKILL.md`
- `skills/code-review/SKILL.md`
- `skills/deep-explore-and-group/SKILL.md`
- `skills/devlang-orchestrator/SKILL.md`
- `skills/answer-question/SKILL.md`
- `skills/orchestrate-change/SKILL.md`
- `skills/map-impact/SKILL.md`
- `skills/deep-context/SKILL.md`
- `skills/refactor/SKILL.md`

Existing wording:

```text
Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
```

Replacement:

```text
Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
```

## 97. Bundled installer help incorrectly requires repository checkout.

Paths:

- `skills/browser-automation/bin/ai-dev-tooling.mjs`
- `skills/codebase-knowledge-graph/bin/ai-dev-tooling.mjs`
- `skills/library-documentation/bin/ai-dev-tooling.mjs`
- `skills/linear-issue-tracking/bin/ai-dev-tooling.mjs`
- `skills/github-operations/bin/ai-dev-tooling.mjs`

Existing wording:

```text
Install skills from the repository root; MCP configuration never starts a server.
```

Replacement:

```text
This installed capsule is self-contained; MCP configuration never starts a server.
```
