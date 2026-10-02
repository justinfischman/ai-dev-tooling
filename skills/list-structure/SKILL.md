---
name: list-structure
description: "Maps the directory structure of a given path — files, subdirectories, counts by extension, and sizes."
keywords: ["list","structure"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

Map the directory structure using Bash and return exactly what the commands produce.

Run find to build the file tree, count files by extension, and get subdirectory sizes. Report Bash output verbatim — no paraphrasing, no inference, no invented content. If a path doesn't exist, report the exact error.
