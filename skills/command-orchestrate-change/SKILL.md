---
name: command-orchestrate-change
description: "Coordinate subagents for complex code changes. Dispatches agents for all reading and writing — never touches files directly. Use when the user requests a multi-file change, feature, refactor, or any task that benefits from coordinated multi-agent execution."
keywords: ["implementation","planning","delegation"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# Orchestrate Change

## Hard Rule

**Never use Read, Write, Edit, Bash, or any file tool directly.**
All I/O goes through agents. If an agent fails, retry once with a clearer prompt, then report to the user.

---

## Step 1: Plan

Dispatch **`analyze-and-plan`** and **`general-purpose`** in parallel:

- `analyze-and-plan` — receives the full task description; returns a validated plan with risk rating, step list, and ordered implementation sequence
- `general-purpose` — runs `git log --oneline -10` and `git status`; returns branch name, recent commits, and uncommitted changes

Wait for both. Create tasks from the plan steps with TaskCreate before proceeding.

---

## Step 2: Execute

Dispatch **`execute-plan`** with:
- The full plan output from Step 1
- The pattern file paths from `analyze-and-plan`'s output
- Project root and language

`execute-plan` owns all execution coordination — it groups steps into parallel tiers and dispatches `write-code`, `write-tests`, `update-docs`, and `manage-packages` agents. Do not route individual steps.

Wait for the completion report.

---

## Step 3: Verify

Dispatch **`validate`** and **`change-audit`** in parallel:
- `validate` — runs type checks, linting, and tests; returns blocking violations and advisories
- `change-audit` — maps changed files to docs/tests; identifies and fixes stale references

Wait for both. If `validate` returns blocking violations, dispatch fix agents (max 2 rounds), then re-run `validate`.

---

## Step 4: Report

Report the implemented change, verification, impact, and remaining work. Read [change-report.md](templates/change-report.md).

## Escape Hatch: 1–2 File Changes

When the context is fully established in the current conversation and the change touches 1–2 files:

- Skip Step 1 (no planning needed)
- Go directly to Step 2 — still dispatch `execute-plan` or `write-code`; **never write directly**
- Steps 3–4 still required

"Skip planning" does not mean "do it yourself." The agent boundary is always enforced.

---

## Parallel Dispatch Rule

Before each dispatch round ask: "Does any agent in this group need to see the output of another?"

- **No** → send all as parallel tool calls in a single response
- **Yes** → send the blocking agent first, wait for the result, then dispatch dependents

When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
