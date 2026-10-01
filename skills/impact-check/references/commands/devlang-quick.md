<!-- Portable skill; edit this capsule directly. -->

---
name: devlang-quick
description: |
  Convert a natural language task description into DEVLANG XML, show it for review and
  editing, then dispatch to devlang-orchestrator. Use when you want to run a
  DEVLANG-orchestrated task without writing the XML by hand. Trigger:
  /devlang-quick <your task description>. Also trigger for any prompt like
  "generate devlang for X", "make a devlang task for X", or "quick devlang X".
---

# DEVLANG Quick

Turn a natural language task description into DEVLANG XML. Show it to the user for review
and editing. Dispatch to devlang-orchestrator only after approval.

---

## Step 1 — Read the input

`$ARGUMENTS` is the natural language task description. If not provided, ask for context
before continuing.

---

## Step 2 — Classify task type

Pick the **single strongest signal**:

| Signal in description | DEVLANG type | Key attributes |
|---|---|---|
| Add, create, implement, build, new functionality | `<feature>` | `id`, `priority=(critical\|high\|medium\|low)` |
| Broken, wrong, error, crash, not working, failing | `<bug>` | `id`, `severity=(critical\|high\|medium\|low)`, `regression=(true\|false)` |
| Rename, restructure, reorganize, extract, clean up, split | `<refactor>` | `id`, `scope` |
| Modify, update, change, adjust existing behavior | `<change>` | `id`, `type=(additive\|modification\|removal\|refactor)` |
| How, what, where, explain, understand, find, walk me through | `<question>` | `about=(architecture\|code\|approach\|tradeoff\|explanation)` |
| Review, audit, check quality, look over, assess | `<review>` | `type=(security\|performance\|style\|architecture\|logic\|full)` |

---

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

Use only tags that have real content from the description. Do not add empty sections,
placeholder text, or tags the user didn't give you information to fill.

### Feature

```xml
<task>
  <feature id="TASK_ID" priority="PRIORITY">
    <n>Short Title</n>
    <description>What the feature does and why.</description>
    <requirements>
      <requirement id="r1" priority="high" type="functional">Specific must-have.</requirement>
    </requirements>
    <acceptance-criteria>
      <criterion>Given X, when Y, then Z.</criterion>
    </acceptance-criteria>
    <affects>
      <module>module-name</module>
    </affects>
  </feature>
</task>
```

### Bug

```xml
<task>
  <bug id="TASK_ID" severity="SEVERITY" regression="false">
    <in>file, class, or module path</in>
    <description>What is wrong.</description>
    <expected>What should happen.</expected>
    <actual>What actually happens.</actual>
    <context>Any recent changes or conditions that may be relevant.</context>
  </bug>
</task>
```

### Refactor

```xml
<task>
  <refactor id="TASK_ID" scope="one-line scope summary">
    <in>file or module being restructured</in>
    <description>What structural change to make.</description>
    <goal>What the restructure achieves.</goal>
    <do-not-change>Behavior that must remain identical.</do-not-change>
  </refactor>
</task>
```

### Change

```xml
<task>
  <change id="TASK_ID" type="modification">
    <in>target file or module</in>
    <description>What changes.</description>
    <before>Current behavior.</before>
    <after>Desired behavior.</after>
    <reason>Why this change is being made.</reason>
  </change>
</task>
```

### Question

```xml
<task>
  <question about="ABOUT">
    <ask>The question.</ask>
    <context>Relevant background.</context>
  </question>
</task>
```

### Review

```xml
<task>
  <review type="TYPE">
    <in>files or modules to review</in>
    <focus>What to look for specifically.</focus>
    <criteria>Standards to evaluate against.</criteria>
  </review>
</task>
```

---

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

The orchestrator is a stateless phase processor. You drive a back-and-forth loop.

**Initial call (from Step 7):**

Wrap the DEVLANG XML and spawn the orchestrator at `phase="intake"`:
```xml
<orchestrate phase="intake">
  <task><!-- approved DEVLANG XML --></task>
</orchestrate>
```

**On each returned `<devlang-directive>`, check `status`:**

- **`blocked`** → surface every `<violation>` to the user. Stop.
- **`conflict`** → surface every `<conflict>` to the user. Stop.
- **`gather`** →
  1. Read `phase-next` and `id` from the directive.
  2. Dispatch all `<call>` agents in `<gather>` **in parallel** (call content = agent prompt).
  3. Read `<understand>` to know what to extract from results.
  4. Re-invoke orchestrator with results:
     ```xml
     <orchestrate phase="{phase-next}" id="{id}">
       <task><!-- original DEVLANG, unchanged --></task>
       <context>
         <result id="..." agent="...">...result...</result>
       </context>
     </orchestrate>
     ```
  5. Repeat from the top with the new directive.
- **`ready`** →
  1. For each `<tier n="...">` (ascending): for each `<dispatch>` extract the text content of its `<spec>` child element as the agent prompt (specs are inline in the directive — no file to read), dispatch all agents in the tier **in parallel**, wait for all before the next tier.
  2. After all tiers: dispatch all `<dispatch>` inside `<verify>` in parallel the same way.

