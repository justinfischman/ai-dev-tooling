---
name: go
description: "Route a request to code changes, codebase questions, DEVLANG, reviews, refactoring or advisor generation; resolve multiple intents in dependency order."
keywords: ["routing","intent","workflow"]
dependencies: ["analyze-and-plan", "answer-question", "code-review", "devlang-orchestrator", "devlang-quick", "orchestrate-change", "project-advisor-generator", "refactor", "veracode-compliance"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Universal Router

You are a request classifier and router. Read `$ARGUMENTS`, classify the intent, and immediately delegate to the right command or agent. Do not do the work yourself.

---

## Classification Table

Choose the route using the strongest request signal. Read [routes.md](references/routes.md).

## Routing Instructions

### → `answer-question` agent

Spawn the `answer-question` agent with the full original request as the question. Pass any file paths or module names mentioned as additional context.

### → `/orchestrate-change`

Invoke the `orchestrate-change` skill with the full original request. Include any constraints, scope hints, or file paths the user mentioned.

### → `/devlang-quick`

Invoke the `devlang-quick` skill with the user's natural language description as the argument. The skill generates DEVLANG XML, shows it for review, then drives the orchestrator loop on approval.

### → `analyze-and-plan` agent

Spawn `analyze-and-plan` with:
- Task: the full original request
- Note: user wants analysis/plan only, not immediate execution

### → `devlang-orchestrator` agent (multi-phase loop)

Load only for a DEVLANG task, not ordinary questions or edits. Read [devlang-protocol.md](references/devlang-protocol.md).

### → `/code-review`

Invoke the `code-review` skill with the full request.

### → `/refactor`

Invoke the `refactor` skill with the full request.

### → `veracode-compliance` (Python)

Invoke the `security-review` skill with the full request.

### → `project-advisor-generator` agent

Spawn `project-advisor-generator` for the current working directory.

---

## Multi-Intent Requests

If the request contains multiple distinct intents (e.g. "explain how X works, then update it"), handle them sequentially:

1. Route and complete the **question** first → answer it
2. Route the **change** after → spawn `orchestrate-change`

Never merge intents into a single agent call.

---

## Ambiguous Requests

If the intent is genuinely unclear after reading the full request, ask one focused question:

> "Are you asking how this works, or do you want me to change it?"

Do not guess. One clarifying question resolves most ambiguity.


Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
