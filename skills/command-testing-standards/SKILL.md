---
name: command-testing-standards
description: "Reference for testing standards — what to test, naming conventions, structure, assertion quality, mocking guidelines, and coverage expectations for Python and TypeScript."
keywords: ["tests","pytest","vitest","coverage"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# testing standards

Design behavior-focused tests and assess assertions, mocking, and coverage.

Read [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.

When a step names a supporting workflow or role, find it in [the dependency index](references/dependencies.md) and read only that definition.
