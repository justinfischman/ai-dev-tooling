# update-docs execution details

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

4. **Edit only stale sections** within assigned document ownership — make the minimum change that makes the doc accurate again. Do not touch sections that are still correct.

5. **Rules for writing good doc content:**
   - One sentence per concept — no padding, no filler
   - Parameters: name, type, and what it does — nothing more
   - Examples must use real import paths and real types that actually exist
   - Never restate what type annotations already say
   - No "this function does X by doing Y" — just "does X"

## Output

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.

## Protected Configuration Directories

If a documentation or configuration path is protected, respect the current client’s policy. Never change execution mechanisms to bypass denied access. If editing is unavailable or outside ownership, return a scoped documentation-edit work requirement and the evidence supporting the proposed changes.
