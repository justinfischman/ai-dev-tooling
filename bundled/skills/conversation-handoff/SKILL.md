---
name: conversation-handoff
description: Create a handoff summary of decisions, changed files, validation and
  remaining work for a fresh conversation.
keywords:
  - handoff
  - context
  - resume
input_schema:
  type: object
  properties:
    conversation_state:
      type: string
      description: Decisions, work completed, and current context.
    next_task:
      type: string
      description: Task or continuation objective.
  required:
    - conversation_state
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Conversation Handoff

## Input

- **conversation_state**: Decisions, work completed, and current context.
- **next_task**: Task or continuation objective.


Generate a structured summary of the current conversation for copy/paste into a new chat to resume work seamlessly.

## When to Use

- User explicitly asks for a handoff summary
- Essential context is becoming unreliable or incomplete
- User wants to pause and resume later
- Context is getting too long and a fresh start would help

## Process

### Step 1: Gather State

1. **Review the conversation** — identify the user's original goal and any goal evolution
2. **Inspect repository status and diff** — identify scoped changed files and summary
3. **Inspect recent history** — identify commits relevant to the continuation
4. **Identify key files** — files that were read, edited, or discussed
5. **Check todo state** — capture any in-progress or pending todos

### Step 2: Generate the Handoff

Use the template below. Be concrete — actual file paths, actual error messages, actual decisions. No vague summaries.

### Step 3: Present to User

Output the summary inside a single fenced code block (```markdown) so the user can copy it cleanly.

## Output Template

Fill with verified conversation and repository state before handing off. Read [handoff.md](templates/handoff.md).

## Rules

- **Be concrete, not abstract.** File paths, not "the service file." Error messages, not "there was an error."
- **Preserve decisions with rationale.** "Used profile-based config (not per-instance) because X" — not just "used profiles."
- **Include negative knowledge.** Things tried that didn't work are valuable context.
- **Keep it under 150 lines.** A handoff that's too long defeats the purpose.
- **Never omit Warnings.** Even if empty, state "None" — it signals the section was considered.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Inspect conversation decisions, completed work, outstanding tasks, and repository status/diff/history when relevant. Return a concrete resumable handoff; repository inspection remains read-only.
