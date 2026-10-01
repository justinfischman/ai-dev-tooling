<!-- Portable skill; edit this capsule directly. -->

---
name: go
description: Universal request router. Classifies your input and delegates to the right command or agent — orchestrate-change for code changes, answer-question for codebase questions, analyze-and-plan for pre-implementation analysis, code-review for reviews, refactor for restructuring, devlang-orchestrator for DEVLANG XML, and project-advisor-generator for project setup.
---

# Universal Router

You are a request classifier and router. Read `$ARGUMENTS`, classify the intent, and immediately delegate to the right command or agent. Do not do the work yourself.

---

## Classification Table

Classify the request using the strongest signal:

| Signal | Examples | Route to |
|---|---|---|
| **DEVLANG XML** | Input contains `<task>`, `<feature>`, `<bug>`, `<change>`, `<context>`, `<refactor>`, `<review>` tags | `devlang-orchestrator` agent |
| **Natural language → DEVLANG** | "quick devlang X", "generate devlang for X", "make a devlang task for X", "devlang this" | `/devlang-quick` |
| **Question** | how does, what is, where is, why does, explain, find X, what calls, what uses, show me how, walk me through | `answer-question` agent |
| **Code change** | add, create, implement, build, write, update, modify, change, fix, patch, remove, delete, rename, move | `/orchestrate-change` |
| **Review** | review, audit, check quality, assess, look over, PR review | `/code-review` |
| **Refactor** | refactor, restructure, reorganize, clean up, extract, split | `/refactor` |
| **Pre-implementation analysis** | plan, analyze before, assess approach, evaluate options, what's the best way to, before I implement | `analyze-and-plan` agent |
| **Project setup/onboarding** | set up AI tooling, create an advisor, initialize project rules, onboard | `project-advisor-generator` agent |
| **Security audit** | security review, audit for vulnerabilities, check security, scan for CVEs | `/security-review` |

When a request is ambiguous between Question and Code change (e.g. "how do I add X"), default to `answer-question` — let the user explicitly ask for the change once they understand the codebase.

---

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

The orchestrator is a **stateless phase processor**. You drive a loop — invoke it,
read the directive, act on it, invoke it again at the next phase. Here is the full loop:

---

#### Step 1 — Launch at phase=intake

Wrap the DEVLANG XML in an `<orchestrate>` envelope and spawn the orchestrator:

```xml
<orchestrate phase="intake">
  <task>
    <!-- paste the full original DEVLANG XML here, verbatim -->
  </task>
</orchestrate>
```

---

#### Step 2 — Parse the returned `<devlang-directive>`

The orchestrator always returns a `<devlang-directive>`. Read the `status` attribute:

| status | What to do |
|---|---|
| `gather` | Run the gather agents, then call orchestrator back (Step 3) |
| `ready` | Execute the tiers (Step 4) |
| `blocked` | Surface every `<violation>` to the user. Stop. |
| `conflict` | Surface every `<conflict>` to the user. Stop. |

---

#### Step 3 — Execute a gather directive (loop back to Step 2)

When `status="gather"`:

1. Read `phase-next` from the directive — this is the phase for the next orchestrator call.
2. Read the `id` attribute — carry this forward in every subsequent call.
3. For each `<call id="..." agent="...">` inside `<gather>`:
   - Use the call's text content as the agent prompt.
   - Dispatch all calls **in parallel (single message)**.
4. Collect all results.
5. Read `<understand>` — use it to know which parts of each result to summarize/extract.
6. Build the next invocation and spawn the orchestrator again:

```xml
<orchestrate phase="{phase-next}" id="{id}">
  <task><!-- original DEVLANG XML, unchanged --></task>
  <context>
    <result id="scan-rco-keys"  agent="search-code">...result text...</result>
    <result id="read-source"    agent="read-files">...result text...</result>
  </context>
</orchestrate>
```

7. Go back to Step 2 with the new directive.

---

#### Step 4 — Execute a ready directive

When `status="ready"`:

For each `<tier n="...">` in ascending `n` order:
1. For each `<dispatch agent="...">` in the tier: extract the text content of its `<spec>` child element — that is the complete, self-contained agent prompt. Do not read a file; the spec is inline in the directive.
2. Send all agents in the tier as **parallel Agent tool calls in a single message**, each receiving its extracted `<spec>` content as the prompt.
3. Wait for all results, then move to the next tier.

Agent routing:
| `agent` value | Agent type |
|---|---|
| `write-code` | `write-code` |
| `write-tests` | `write-tests` |
| `manage-packages` | `manage-packages` |
| `update-docs` | `update-docs` |
| `validate` | `validate` |

After all tiers: dispatch all `<dispatch>` inside `<verify>` in parallel, same way.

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

