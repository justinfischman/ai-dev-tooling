---
name: walk-project-notes
description: "Gather scoped project context by walking the _notes knowledge base, tags and wikilinks before reporting or applying findings."
keywords: ["notes","wikilinks","knowledge"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

# Walk Project Notes

**Prerequisite:** This skill requires a `_notes/` directory with a wikilink-based knowledge base. If no `_notes/` directory exists in the project root, skip this skill.

Traverse the `_notes/` knowledge graph to build a structured context map before starting work.

## Step 1: Read the Index

Read `_notes/index.note-md` to get the full map of available notes. This file organizes notes by scope — typically framework vs. project-specific directories.

## Step 2: Identify Relevant Notes by Tags

Identify the appropriate scope, layer, resource, and task tags. Read [tag-types.md](references/tag-types.md).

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

Summarize relevant notes, entities, and missing knowledge. Read [context-map.md](templates/context-map.md).

## Step 6: Apply or Report

- If context is sufficient, apply it to the current task
- If notes conflict with what you're about to do — stop and report
- If no relevant notes exist, note the gap for documentation
