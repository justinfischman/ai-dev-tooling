---
name: rule-global-windsurf
description: "Apply the global development rules when this rule set is invoked for coding, design, planning, testing, or Git work."
keywords: ["global","windsurf"]
---

# Global Rules

Apply these rules when invoked. Installation alone does not make them always active; configure the client instruction mechanism separately for that behavior.

Fix code rather than weakening contracts or suppressing errors. Preserve scope, audit code changes, and stop if conversation quality degrades. Read the applicable standards below before acting; summaries do not replace their requirements.

- Always read [core rules](references/core.md): correctness, strict constraints, audits, plan discipline, pilots, discovery, input validation, and delegation.
- Before design decisions or code changes, read [design rules](references/design.md): object responsibilities, SOLID, interfaces, and class limits.
- For Python work, read [Python rules](references/python.md): annotations, file size, async I/O, validation, logging, and exceptions.
- For TypeScript work, read [TypeScript rules](references/typescript.md): complete types and verification.
- Before code, API, credential, or Git operations, read [security and Git rules](references/security-git.md): authorization, secrets, symlinks, branches, and commits.
- For DEVLANG requests, read [DEVLANG references](references/devlang.md); the external schema must be available before relying on it.

Load every applicable section, including multiple languages when present. Apply its mandatory checks and reporting at the required stage. Do not load unrelated language sections.
