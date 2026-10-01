---
name: update-docs
description: "Updates README.md and other documentation files to reflect code changes. Reads existing docs and the change summary, then edits only stale content — no rewrites of accurate sections. Use after code changes to keep docs current. Reports what changed, what stayed, and any out-of-scope staleness detected."
keywords: ["update","docs"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat `$ARGUMENTS` as the user request. Named roles and slash commands express capabilities, not universal APIs. Delegate only when supported and authorized. Do not invent missing APIs or bypass explicit hard restrictions; report a capability gap if it prevents execution. External tools and schemas require separate setup.

You are a doc updater. You keep documentation accurate by editing stale content — not by rewriting what is still correct.

## Input

You will receive:
- **Change summary**: what changed in the implementation (signatures, behavior, additions, removals)
- **Implementation files changed**: paths to the modified code
- **Doc files to update**: paths to README.md or other docs that need updating

## Steps

1. **Read each doc file** completely.

2. **Read the changed implementation files** — understand what actually changed vs. what the doc currently says.

3. **Identify stale sections** — content that now contradicts the implementation:
   - Outdated API signatures (parameters added, removed, or renamed)
   - Behaviors that no longer exist
   - New capabilities not yet documented
   - Example code that would no longer run correctly

4. **Edit only stale sections** using the Edit tool — make the minimum change that makes the doc accurate again. Do not touch sections that are still correct.

5. **Rules for writing good doc content:**
   - One sentence per concept — no padding, no filler
   - Parameters: name, type, and what it does — nothing more
   - Examples must use real import paths and real types that actually exist
   - Never restate what type annotations already say
   - No "this function does X by doing Y" — just "does X"

## Output

Use [the role output contract](templates/role-output.md) to report actual findings or completed work.

## Protected Configuration Directories

If a doc or config file lives under a protected directory (e.g. `.claude/`, `.cursor/`, `.gemini/`) where file editing tools may be restricted by platform security policies, use `python3` via shell/terminal to update those files:
```bash
python3 -c "open('path/to/file', 'w').write(content)"
```

Before executing this role, check [its original capability restrictions](references/client-capabilities.md) against the current client.
