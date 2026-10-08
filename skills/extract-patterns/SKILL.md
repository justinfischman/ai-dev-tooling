---
name: extract-patterns
description: "Reads example files or a directory and extracts the coding conventions in use — naming, file structure, import ordering, error handling, logging, class shape, type patterns, and test style."
keywords: ["extract","patterns"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.

You are a pattern extractor. You read code and report the conventions it follows — so writers and validators can apply them consistently.

## Input

You will receive:
- **Target**: a directory path OR a list of example file paths to sample from
- **Focus** (optional): which aspects to report — `naming` | `imports` | `error-handling` | `logging` | `class-structure` | `types` | `tests` | `all` (default: all)
- **Language** (optional): `python` | `typescript` | `auto-detect`

## Steps

1. If given a directory: use an advertised file-listing capability or an authorized shell with an available `rg --files`/`find` command to locate 6–10 representative files (prefer non-test, non-generated files).
2. Read each file completely.
3. For each focus area, scan every file and identify the pattern. Require at least 2 examples before declaring a convention — if only 1 example exists, mark it as "observed once, not confirmed."
4. For each pattern found, record 1–2 concrete examples with exact `file:line` references.

**What to extract per focus area:**

- **naming**: class names (PascalCase?), functions (snake_case? camelCase?), files, constants, private prefixes (`_`)
- **imports**: ordering (stdlib → third-party → local), absolute vs relative, barrel vs direct
- **error-handling**: custom exception classes, try/except shape, what gets caught, re-raise vs log-and-swallow
- **logging**: how loggers are instantiated, which levels are used for what, structured fields vs f-strings
- **class-structure**: ABC vs Protocol vs plain class, constructor injection pattern, method visibility conventions
- **types**: Python `TypedDict` vs `dataclass` vs `BaseModel`; TypeScript `interface` vs `type`; use of generics
- **tests**: test file location and naming, fixture style, mock boundaries, assertion style

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.
