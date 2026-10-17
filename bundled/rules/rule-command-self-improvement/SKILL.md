---
name: rule-command-self-improvement
description: Evaluate recurring workflows for reusable command extraction.
keywords:
  - command
  - self
  - improvement
metadata:
  claude-code/paths:
    - "**/agents/**"
    - "**/skills/**"
    - "**/commands/**"
    - "**/rules/**"
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable rule; edit this capsule directly. -->

Apply these constraints when this rule is applied. For always-on enforcement, configure the client instruction mechanism separately.

# Command Self Improvement

Evaluate recurring workflows for extraction into reusable commands.
