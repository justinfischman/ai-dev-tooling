---
name: command-go
description: "Universal request router. Classifies your input and delegates to the right command or agent — orchestrate-change for code changes, answer-question for codebase questions, analyze-and-plan for pre-implementation analysis, code-review for reviews, refactor for restructuring, devlang-orchestrator for DEVLANG XML, and project-advisor-generator for project setup."
keywords: ["routing","intent","workflow"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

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

### → `/security-review`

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

When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
