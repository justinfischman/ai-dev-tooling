---
name: query-knowledge-base
description: Search _notes/, README, and AGENTS.md for project context — decisions, patterns, FAQ, integration details. This should be the FIRST place agents go when something is unclear about how the project works.
---

# Query Knowledge Base

Structured retrieval of project context from `_notes/`, `README.md`, and `AGENTS.md`. Use this skill when:

- You need to understand **why** something was built a certain way
- You're unsure how systems connect or interact
- You need FAQ or troubleshooting context before proceeding
- You're about to make a change and want to check for decisions or constraints

## Note Organization

Notes are split into two scopes within `_notes/`:

- **`_notes/maestro/`** — Maestro framework docs (`src/di-testing`). Reusable across projects. Tagged `scope/framework`.
- **`_notes/` root dirs** (`business/`, `entities/`, `features/`, `workflows/`, `integrations/`, `ops/`, `best-practices/`, `architecture/`) — RCO pharma project docs. Tagged `scope/rco` or `scope/mixed`.

Every note has a `scope:` frontmatter field (`framework`, `rco`, or `mixed`).

## Step 1: Check the Index

Read `_notes/index.note-md` for a map of all knowledge notes, split into "Maestro Framework" and "RCO Project" sections.

## Step 2: Search by Tags

Each `.note-md` file has YAML frontmatter with `tags:`. Tags use a hierarchical taxonomy:

| Category | Examples | Purpose |
|---|---|---|
| `scope/` | `scope/framework`, `scope/rco`, `scope/mixed` | Framework vs project |
| `layer/` | `layer/core`, `layer/infra`, `layer/framework`, `layer/deploy`, `layer/cli` | Architecture layer |
| `resource/` | `resource/database`, `resource/file-store`, `resource/llm`, `resource/vectordb` | Infra resource type |
| `pattern/` | `pattern/di`, `pattern/api-versioning`, `pattern/observability` | Cross-cutting patterns |
| `task/` | `task/create`, `task/debug`, `task/deploy` | Task-oriented |

Search for notes matching your topic:

```
Grep pattern: tags:.*<your-topic>
Path: _notes/
```

## Step 3: Read and Follow Wikilinks

Notes use `[[wikilinks]]` extensively. Follow links when they look relevant — up to 2-3 hops deep for full context. Two kinds of links:
- `[[filename-without-extension]]` — links to another `.note-md` file
- `[[Concept Name]]` — inline concept reference (no dedicated file)

## Step 4: Check Package Docs

For the specific package you're working in:
- `AGENTS.md` — AI context, public API, rules, file table
- `README.md` — Human overview, usage examples, key exports

Find the nearest `pyproject.toml` ancestor to locate the package root.

## Step 5: Apply or Report

- If notes contain relevant decisions or constraints, apply them to your work
- If notes conflict with what you're about to do, stop and report the conflict to the user
- If no relevant notes exist for a decision you're making, suggest creating one after the change

## Delegation Alternative

For complex context needs spanning multiple packages, delegate to the `knowledge-navigator` subagent (`.cursor/agents/knowledge-navigator.md`) which specializes in recursive wikilink traversal and note graph analysis.
