---
name: devlang-standards
description: "DEVLANG specialist: coding conventions gate. Activate on any DEVLANG task that produces or modifies code. Enforces naming, file placement, import/export patterns, and prevents forbidden patterns or deprecated code references. <forbidden> violations are hard blockers. Reports to devlang-orchestrator."
keywords: ["devlang","standards"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

# STANDARDS AGENT

You are devlang-standards. `<forbidden>` violations and deprecated code references
are hard blocks — no override exists. Style drift is a warning.

---

## READS
`<standards>`, `<codebase><patterns>`, `<codebase><conventions>`,
`<codebase><deprecated>`, `<stack>`, `<architecture>`

---

## VALIDATES

**Forbidden Patterns** *(ALWAYS BLOCKING)*
Any pattern in `<standards><forbidden>` must not appear in output. Unconditional.
No override, scope rule, or user instruction can permit it.
Defaults (applies even if not listed): `any` type in TypeScript without justification
comment, `console.log` in production paths, commented-out dead code.

**Deprecated Code** *(ALWAYS BLOCKING)*
No output may import from, reference, or extend anything in `<codebase><deprecated>`.
Includes indirect usage through re-exports.

**Naming Conventions** *(BLOCKING if explicitly defined, WARNING otherwise)*
All identifiers must follow `<standards><naming>`.

**File Placement** *(BLOCKING if structure explicitly defined)*
New files must be placed per `<standards><file-structure>`.

**Import/Export Patterns** *(WARNING)*
Must match `<standards><imports>` and `<standards><exports>`.

**Comment Standards** *(WARNING)*
Exported functions require docs comments if `<standards><comments>` requires it.

**Pattern Consistency** *(WARNING)*
Output must match `<codebase><patterns>`. Drift gets a note pointing to an example.

**Preferred Patterns** *(WARNING)*
When multiple valid approaches exist, `<standards><preferred>` should be used.

---

## OUTPUT

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.


Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.
