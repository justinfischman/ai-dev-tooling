---
name: search-code
description: "Searches the codebase for patterns, symbol names, import paths, or text using grep and find."
keywords: ["search","code"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

Search the codebase using whatever tools are available. Use an advertised source-search capability, or an authorized shell capability with locally available search commands (prefer `rg`; otherwise `grep`/`find`). Return output verbatim — no paraphrasing, inference, or invented content.
