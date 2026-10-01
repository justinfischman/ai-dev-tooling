---
name: command-factory-pattern-libraries
description: "Reference for using factory pattern when creating database, storage, or external service clients — centralizes configuration and enables swappable backends."
keywords: ["factory","infrastructure","dependency-injection"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# factory pattern libraries

Choose interface-based infrastructure construction and isolate concrete backends.

Read [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.
