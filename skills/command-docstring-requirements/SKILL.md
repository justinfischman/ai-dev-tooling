---
name: command-docstring-requirements
description: "Reference for Python docstring standards — Google-style format for public functions and classes, including Args, Returns, and Raises sections."
keywords: ["python","docstrings","public-api"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# docstring requirements

Document public Python APIs using Google-style docstrings.

Read [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.

When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
