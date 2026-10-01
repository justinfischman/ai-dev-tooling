---
name: command-devlang-quick
description: "Convert a natural language task description into DEVLANG XML, show it for review and editing, then dispatch to devlang-orchestrator. Use when you want to run a DEVLANG-orchestrated task without writing the XML by hand. Trigger: /devlang-quick <your task description>. Also trigger for any prompt like \"generate devlang for X\", \"make a devlang task for X\", or \"quick devlang X\"."
keywords: ["devlang","xml","orchestration"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# DEVLANG Quick

Turn a natural language task description into DEVLANG XML. Show it to the user for review
and editing. Dispatch to devlang-orchestrator only after approval.

---

## Step 1 — Read the input

`$ARGUMENTS` is the natural language task description. If not provided, ask for context
before continuing.

---

## Step 2 — Classify task type

Choose the task tag and its supported attributes. Read [task-types.md](references/task-types.md).

## Step 3 — Extract metadata

From the natural language, infer:

- **id**: concise `snake_case` identifier derived from the task noun + verb (e.g., `add_rate_limit`, `fix_login_500`, `refactor_validator`)
- **priority / severity**: infer from urgency cues ("blocking", "critical", "minor", "when you get a chance") → default to `medium` for features/changes, `high` for bugs
- **affected areas**: any files, modules, services, or components the user named → `<affects>`
- **requirements / acceptance criteria**: any "must", "should", "needs to" → `<requirement>` or `<criterion>`
- **exclusions**: any "not", "don't touch", "leave alone", "out of scope" → `<out-of-scope>` or `<do-not-change>`
- **regression** (bugs only): `true` if the user says it used to work, `false` otherwise

---

## Step 4 — Generate minimal DEVLANG XML

Choose the matching XML blueprint; this is an example library, not the external DEVLANG XSD. Read [task-blueprints.md](templates/task-blueprints.md).

## Step 5 — Present for review

Output **only** the following block — no preamble, no analysis, no next steps:

````
Here's the generated DEVLANG:

```xml
<task>
  ...
</task>
```

Edit the XML in your reply, or say **"send it"** to dispatch as-is.
````

---

## Step 6 — Wait

Do **not** dispatch. Do **not** add anything else. Stop and wait for the user's reply.

---

## Step 7 — Dispatch

When the user replies:

- **Edited XML** → use their version verbatim
- **Approval phrase** ("send it", "go", "looks good", "approve", "yes", "ship it") → use the originally generated version

Spawn the `devlang-orchestrator` agent with the approved XML as the entire prompt. Nothing else — the orchestrator builds its own world model from the project context it inherits.

---

## Step 8 — Drive the orchestrator loop

Drive the phase protocol only after approval of the task. Read [phase-protocol.md](references/phase-protocol.md).


When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
