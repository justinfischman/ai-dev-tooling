---
name: devlang-quick
description: "Convert a natural-language task into DEVLANG XML, present it for review, then drive orchestration only after approval."
keywords: ["devlang","xml","orchestration"]
dependencies: ["devlang-orchestrator"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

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



Use installed canonical skills listed in `dependencies` for named roles. Install missing dependencies before executing their steps; skill installation does not create native agent APIs.
