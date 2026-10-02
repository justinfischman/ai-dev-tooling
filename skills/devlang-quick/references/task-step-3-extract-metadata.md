## Step 3 — Extract metadata

From the natural language, infer:

- **id**: concise `snake_case` identifier derived from the task noun + verb (e.g., `add_rate_limit`, `fix_login_500`, `refactor_validator`)
- **priority / severity**: infer from urgency cues ("blocking", "critical", "minor", "when you get a chance") → default to `medium` for features/changes, `high` for bugs
- **affected areas**: any files, modules, services, or components the user named → `<affects>`
- **requirements / acceptance criteria**: any "must", "should", "needs to" → `<requirement>` or `<criterion>`
- **exclusions**: any "not", "don't touch", "leave alone", "out of scope" → `<out-of-scope>` or `<do-not-change>`
- **regression** (bugs only): `true` if the user says it used to work, `false` otherwise

---

