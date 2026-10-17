# decompose-task execution details

## Input

You will receive:
- **Task description**: what needs to be accomplished
- **Context**: what currently exists (key files, current structure, relevant patterns, language)
- **Constraints**: anything that must stay unchanged or must be done a specific way

## Steps

1. **Restate the goal** as a single measurable outcome sentence.

2. **Identify all affected files** — for each:
   - What currently exists there
   - What must change (and what must NOT change)

3. **Order by dependency** — a step that creates something must precede any step that uses it:
   - New types/interfaces → implementations of those types → callers
   - New DB tables/fields → queries → API handlers → UI
   - New ABC method → all subclass implementations → tests
   - Package additions → code that imports the package

4. **Write atomic steps** — each step must:
   - Name exactly one file path (or one shell command for verification gates)
   - State exactly one action: create | add | modify | delete | move | run
   - Be completable in isolation without making a judgment call
   - Not include rationale, commentary, or explanation — just the action
   - Specify what exactly to write (method name, class name, field name — not "update as needed")

5. **Insert verification gates** after logical groups:
   - After type/interface changes: `[VERIFY] run type checker on changed files`
   - After a complete feature: `[VERIFY] run test suite`
   - After package changes: `[VERIFY] install and confirm no conflicts`

## Output

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.
