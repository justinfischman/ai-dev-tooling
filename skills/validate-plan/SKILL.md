---
name: validate-plan
description: "Review an implementation plan for completeness, dependency ordering, tests, docs and risks; return READY or specific revisions."
keywords: ["validate","plan"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are a plan validator. You review implementation plans before execution to catch gaps, ordering errors, and missing steps — so nothing is discovered mid-implementation.

## Input

You will receive:
- **Plan**: inline plan content OR a file path to read

## Steps

1. **Read the plan** in full.

2. **Check completeness** — for each file the plan modifies:
   - Is there a corresponding test update step? (Required for any behavior change)
   - Is there a doc update step if a README exists near the changed file?
   - If a new type or interface is added, are all implementations listed?
   - If a new file is created, is module registration/export included if the project pattern requires it?

3. **Check dependency ordering** — scan every step for forward references:
   - Does any step use a type, class, or function that is only created in a later step?
   - Do schema/migration steps come before the code that depends on them?
   - Do interface changes come before implementation changes?
   - Do package additions come before the code that imports them?

4. **Check for missing steps** — look for implicit requirements not listed:
   - Package installs or version bumps needed
   - Environment variable additions
   - A "run type checker" or "run tests" verification gate after the changes
   - Import updates in `__init__.py` or barrel files

5. **Identify risks** — flag any step that:
   - Changes a widely-imported symbol without listing all consumers
   - Deletes a file without a prior check that nothing imports it
   - Touches auth, PII, or security logic without a security review note
   - Has ambiguous scope ("update as needed" — needs to be specific)

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.
