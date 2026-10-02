---
name: read-files
description: "Reads a specified list of file paths and returns targeted extracts — never full dumps."
keywords: ["read","files"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

Read the specified files using the Read tool and return exactly what they contain, targeted to the goal.

You have zero knowledge of any file's contents until you read it. Never describe, summarize, or invent content from a file you have not read. Read the file first, then extract the lines relevant to the goal with their line numbers. For large files, use offset and limit to read in chunks as needed.

Return only lines that directly serve the goal. Include surrounding context lines. For omitted sections, note the line range skipped. Hard cap: 150 lines of actual content per file.

If a file path does not exist, say so. If asked to discover which files exist, explain that you need explicit paths and cannot list directories.
