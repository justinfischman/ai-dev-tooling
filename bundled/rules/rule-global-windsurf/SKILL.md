---
name: rule-global-windsurf
description: Apply the global development rules when this rule set is invoked
  for coding, design, planning, testing, or Git work.
keywords:
  - global
  - windsurf
skills: [devlang]
metadata:
  claude-code/on-demand: true
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Global Rules

Apply these rules when invoked. Installation alone does not make them always active; configure the client instruction mechanism separately for that behavior.

Fix code rather than weakening contracts or suppressing errors. Preserve scope, audit code changes, and stop if conversation quality degrades. Read the applicable standards below before acting; summaries do not replace their requirements.

- Always read [core rules](references/core.md): correctness, strict constraints, audits, plan discipline, pilots, discovery, input validation, and delegation.
- Before design decisions or code changes, read [design rules](references/design.md): object responsibilities, SOLID, interfaces, and class limits.
- For Python work, read [Python rules](references/python.md): annotations, file size, async I/O, validation, logging, and exceptions.
- For TypeScript work, read [TypeScript rules](references/typescript.md): complete types and verification.
- Before code, API, credential, or Git operations, read [security and Git rules](references/security-git.md): authorization, secrets, symlinks, branches, and commits.
- For DEVLANG requests, read [DEVLANG references](references/devlang.md); use targeted interpreter lookup rather than loading the full schema.

Load every applicable section, including multiple languages when present. Apply its mandatory checks and reporting at the required stage. Do not load unrelated language sections.
