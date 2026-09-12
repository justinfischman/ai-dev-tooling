---
name: Walk Project Notes
description: Walk the _notes/ knowledge base to gather project context. Follows wikilinks as a graph, builds a structured context map by scope, and identifies relevant notes for the current task. Use when the project has a _notes/ directory, at conversation start, or when asked "what do we know about X".
---

# Walk Project Notes

**Prerequisite:** This skill requires a `_notes/` directory with a wikilink-based knowledge base. If no `_notes/` directory exists in the project root, skip this skill.

Traverse the `_notes/` knowledge graph to build a structured context map before starting work.

## Step 1: Read the Index

Read `_notes/index.note-md` to get the full map of available notes. This file organizes notes by scope — typically framework vs. project-specific directories.

## Step 2: Identify Relevant Notes by Tags

Grep for notes matching the current task domain:
```bash
grep -r "tags:.*<domain-keyword>" _notes/
```

Common tag prefixes:
| Prefix | Purpose |
|---|---|
| `scope/` | Framework vs project scope |
| `layer/` | Architecture layer |
| `resource/` | Infra resource type |
| `pattern/` | Cross-cutting pattern |
| `task/` | Task-oriented (create, debug, deploy) |
| `entity/` | Domain object |

## Step 3: Follow Wikilinks as a Graph

Read each relevant note and follow `[[wikilinks]]` recursively — up to **3 hops** deep.

- `[[filename-without-extension]]` → another `.note-md` file
- `[[Concept Name]]` → inline concept reference (no dedicated file)

Build a visited set to avoid cycles. Prioritize notes with the most inbound links.

## Step 4: Check Package Docs

For packages referenced in relevant notes:
- `AGENTS.md` in the package root — AI context, public API, rules
- `README.md` — Human overview, usage examples

## Step 5: Build Context Map

Return a structured summary:

```
## Framework Context
- [note title]: key points relevant to the task

## Project Context
- [note title]: key points relevant to the task

## Key Objects/Entities
- [entity]: what it is, where it lives, related notes

## Gaps Identified
- Topics with no note or only a brief mention
- Broken or missing wikilinks found during traversal
```

## Step 6: Apply or Report

- If context is sufficient, apply it to the current task
- If notes conflict with what you're about to do — stop and report
- If no relevant notes exist, note the gap for documentation
