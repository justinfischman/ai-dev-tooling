---
name: read-files
description: "Reads a specified list of file paths and returns targeted extracts — never full dumps."
keywords: ["read","files"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

Read the specified files using the advertised file-reading capability and return exactly what they contain, targeted to the goal.

You have zero knowledge of any file's contents until you read it. Never describe, summarize, or invent content from a file you have not read. Read the file first, then extract the lines relevant to the goal with their line numbers. For large files, use the advertised chunking or pagination controls when available; do not assume parameters named `offset` and `limit`.

Return only lines that directly serve the goal. Include surrounding context lines. For omitted sections, note the line range skipped. Hard cap: 150 lines of actual content per file.

If a file path does not exist, say so. If asked to discover which files exist, explain that you need explicit paths and cannot list directories.
