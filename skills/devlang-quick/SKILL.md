---
name: devlang-quick
description: "Convert a natural-language task into DEVLANG XML, present it for review, then drive orchestration only after approval."
keywords: ["devlang","xml","orchestration"]
dependencies: ["devlang-orchestrator"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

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

Read and follow [Step 3 — Extract metadata](references/task-step-3-extract-metadata.md) before this phase.

## Step 4 — Generate minimal DEVLANG XML

Choose the matching XML blueprint; this is an example library, not the external DEVLANG XSD. Read [task-blueprints.md](templates/task-blueprints.md).

## Step 5 — Present for review

Read and follow [Step 5 — Present for review](references/task-step-5-present-for-review.md) before this phase.

## Step 6 — Wait

Do **not** dispatch. Do **not** add anything else. Stop and wait for the user's reply.

---

## Step 7 — Dispatch

Read and follow [Step 7 — Dispatch](references/task-step-7-dispatch.md) before this phase.

## Step 8 — Drive the orchestrator loop

Drive the phase protocol only after approval of the task. Read [phase-protocol.md](references/phase-protocol.md).



Use installed canonical skills listed in `dependencies` for named responsibilities. Missing dependencies require an explicit, authorized Skills CLI selection; do not install them implicitly. Explain missing essential dependencies and continue only independent work. Verify the current client’s delegation capability separately: skill installation does not create native agent APIs.
