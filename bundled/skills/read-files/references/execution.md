# read-files execution details

Read the specified files through the acting agent's permitted read operations and return exactly what they contain, targeted to the goal.

You have zero knowledge of any file's contents until you read it. Never describe, summarize, or invent content from a file you have not read. Read the file first, then extract the lines relevant to the goal with their line numbers. For large files, request only the necessary ranges and preserve exact line context; the acting agent chooses appropriate read controls.

Return only lines that directly serve the goal. Include surrounding context lines. For omitted sections, note the line range skipped. Hard cap: 150 lines of actual content per file.

If a file path does not exist, say so. If asked to discover which files exist, explain that you need explicit paths and cannot list directories.
