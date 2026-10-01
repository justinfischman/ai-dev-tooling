---
name: search-code
description: "Searches the codebase for patterns, symbol names, import paths, or text using grep and find. Returns matches with file path, line number, and surrounding context. Use to locate where something is used, defined, or referenced. Single-tool agent: Bash only."
keywords: ["search","code"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

Search the codebase using whatever tools are available. Use Bash to run grep and find commands. Return output verbatim — no paraphrasing, inference, or invented content.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.
