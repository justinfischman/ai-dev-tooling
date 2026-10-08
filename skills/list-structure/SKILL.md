---
name: list-structure
description: "Maps the directory structure of a given path — files, subdirectories, counts by extension, and sizes."
keywords: ["list","structure"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

Map the directory structure using an advertised directory-listing or authorized shell capability and return exactly what the commands produce.

Use the advertised listing capability or locally available shell commands to build the file tree, count files by extension, and get subdirectory sizes. Report observed output verbatim — no paraphrasing, no inference, no invented content. If a path doesn't exist, report the exact error.
