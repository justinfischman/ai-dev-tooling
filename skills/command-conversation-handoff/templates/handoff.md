<!-- Portable skill; edit this capsule directly. -->

# Output Template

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
