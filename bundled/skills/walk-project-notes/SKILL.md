---
name: walk-project-notes
description: Gather scoped project context by walking the _notes knowledge base, tags
  and wikilinks before reporting or applying findings.
keywords:
  - notes
  - wikilinks
  - knowledge
input_schema:
  type: object
  properties:
    notes_root:
      type: string
      description: Project notes directory or index.
    question:
      type: string
      description: Requested context or question.
  required:
    - notes_root
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Walk Project Notes

## Input

- **notes_root**: Project notes directory or index.
- **question**: Requested context or question.


**Prerequisite:** This skill requires a `_notes/` directory with a wikilink-based knowledge base. If no `_notes/` directory exists in the project root, skip this skill.

Traverse the `_notes/` knowledge graph to build a structured context map before starting work.

1. **Read the Index**

Read `_notes/index.note-md` to get the full map of available notes. This file organizes notes by scope — typically framework vs. project-specific directories.

2. **Identify Relevant Notes by Tags**

Identify the appropriate scope, layer, resource, and task tags. Read [tag-types.md](references/tag-types.md).

3. **Follow Wikilinks as a Graph**

Read each relevant note and follow `[[wikilinks]]` recursively — up to **3 hops** deep.

- `[[filename-without-extension]]` → another `.note-md` file
- `[[Concept Name]]` → inline concept reference (no dedicated file)

Build a visited set to avoid cycles. Prioritize notes with the most inbound links.

4. **Check Package Docs**

For packages referenced in relevant notes:
- `AGENTS.md` in the package root — AI context, public API, rules
- `README.md` — Human overview, usage examples

5. **Build Context Map**

Summarize relevant notes, entities, and missing knowledge. Read [context-map.md](templates/context-map.md).

6. **Apply or Report**

- If context is sufficient, apply it to the current task
- If notes conflict with what you're about to do — stop and report
- If no relevant notes exist, note the gap for documentation

## Output

Return the requested result, affected targets, checks actually performed, and unresolved prerequisites. Distinguish a proposed action from an executed and verified action.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Read the notes index, follow relevant wikilinks up to three hops with a visited set, and inspect related package guidance. Return scoped context and contradictions; missing notes permit the documented skip.
