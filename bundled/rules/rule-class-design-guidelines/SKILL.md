---
name: rule-class-design-guidelines
description: Apply composition, injection, and class complexity limits when
  designing or reviewing classes.
keywords:
  - class
  - design
  - guidelines
metadata:
  claude-code/paths:
    - "**/*.{py,pyi,ts,tsx,mts,cts,js,jsx,mjs,cjs}"
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

<!-- Portable rule; edit this capsule directly. -->

Apply these constraints when this rule is applied. For always-on enforcement, configure the client instruction mechanism separately.

# Class Design Guidelines

Prefer composition over deep inheritance (max 3 levels). Use constructor injection for all dependencies. Avoid God classes (max 5-6 dependencies).
