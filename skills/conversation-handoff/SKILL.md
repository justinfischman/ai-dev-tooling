---
name: conversation-handoff
description: "Create a handoff summary of decisions, changed files, validation and remaining work for a fresh conversation."
keywords: ["handoff","context","resume"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Conversation Handoff

Generate a structured summary of the current conversation for copy/paste into a new chat to resume work seamlessly.

## When to Use

- User explicitly asks for a handoff summary
- Conversation degradation detected (per `conversation-degradation-stop` rule)
- User wants to pause and resume later
- Context is getting too long and a fresh start would help

## Process

### Step 1: Gather State

1. **Review the conversation** — identify the user's original goal and any goal evolution
2. **Check git status** — run `git status` and `git diff --stat` to see what's changed
3. **Check recent commits** — run `git log --oneline -10` for recent work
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
