# extract-patterns execution details

## Input

You will receive:
- **Target**: a directory path OR a list of example file paths to sample from
- **Focus** (optional): which aspects to report — `naming` | `imports` | `error-handling` | `logging` | `class-structure` | `types` | `tests` | `all` (default: all)
- **Language** (optional): `python` | `typescript` | `auto-detect`

## Steps

1. If given a directory: enumerate 6–10 representative files within the assigned scope (prefer non-test, non-generated files).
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

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.
