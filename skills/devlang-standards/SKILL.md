---
name: devlang-standards
description: "DEVLANG specialist: coding conventions gate."
keywords: ["devlang","standards"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the request. Use only available, authorized capabilities; role names are not client APIs. Honor tool restrictions and report capability gaps. External tools/schemas require setup. Use permitted resource access for references; delegate reads when direct file tools are forbidden.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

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
