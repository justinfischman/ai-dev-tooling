---
name: Conversation Handoff
description: Generate a comprehensive handoff summary for starting a fresh chat. Use when the user says "handoff", "summarize for new chat", "fresh start", "context dump", or when conversation degradation is detected.
---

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

```markdown
# Conversation Handoff

## Goal
[1-3 sentences: What the user set out to accomplish. Include the original request and any refinements.]

## Context & Background
[Key domain knowledge, architectural decisions, or constraints a fresh agent needs. Reference specific patterns that were relevant.]

## What Was Completed
[Bulleted list of concrete accomplishments — files created, changes made, bugs fixed, decisions finalized. Use file paths.]

## Current State
- **Branch:** [branch name]
- **Uncommitted changes:** [list files or "none"]
- **Last commit:** [hash + message]
- **Build/test status:** [passing/failing + details if failing]

## What Remains
[Ordered list of remaining work. Specific: "implement X in `path/to/file.py`" not "finish the feature".]

## Key Decisions Made
[Bulleted list of design/architecture decisions made during this conversation. Include WHY each decision was made.]

## Problems Encountered & Solutions
[Bugs, errors, or blockers hit and how they were resolved. Prevents the next chat from repeating mistakes.]

## Relevant Files
- **Modified:** [files changed in this session]
- **Read for context:** [files read but not changed]
- **Need attention next:** [files that will need changes in remaining work]

## Warnings
[Fragile areas, known issues, things that almost went wrong. If none: "None".]
```

## Rules

- **Be concrete, not abstract.** File paths, not "the service file." Error messages, not "there was an error."
- **Preserve decisions with rationale.** "Used profile-based config (not per-instance) because X" — not just "used profiles."
- **Include negative knowledge.** Things tried that didn't work are valuable context.
- **Keep it under 150 lines.** A handoff that's too long defeats the purpose.
- **Never omit Warnings.** Even if empty, state "None" — it signals the section was considered.
