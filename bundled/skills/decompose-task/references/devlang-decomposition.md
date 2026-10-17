# DEVLANG decomposition criteria

## READS
`<task>`, `<feature>`, `<sub-feature>`, `<depends-on>`, `<requirements>`,
`<constraints>`, `<affects>`

---

## DECOMPOSITION RULES

**Rule 1 — One Concern Per Step**
Each step: create one file, modify one function, add tests for one behavior,
update one config. Multiple unrelated changes must be split.

**Rule 2 — Foundation Before Feature**
Order: data models/types → API/services → components → tests.

**Rule 3 — Respect `<depends-on>`**
Steps from a referenced task must fully precede current task steps.

**Rule 4 — Tests Are Steps**
Test files are named steps in the plan, not appendices.

**Rule 5 — Flag Ambiguity Before Decomposing**
Apply `<instructions><assumptions>`:
- `ask`     → halt, ask user to clarify
- `proceed` → assume, state it, decompose
- `flag`    → decompose with stated assumption, mark `[ASSUMED]`

**Rule 6 — One Responsibility Per New File**
A file doing three unrelated things must be split into three files.

---

## OUTPUT

Use [DEVLANG execution-step report](<../templates/devlang-execution-steps.md>) to report actual findings or completed work.
