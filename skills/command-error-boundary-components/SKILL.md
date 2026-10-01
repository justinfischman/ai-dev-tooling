---
name: command-error-boundary-components
description: "Reference for React error boundary requirements — components handling async data or third-party libraries must wrap in error boundaries or include inline error handling."
keywords: ["react","errors","fallbacks"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# error boundary components

Design React rendering fallbacks and separate asynchronous request error handling.

Read [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.
