## Step 3: Assess Completeness

After obtaining required evidence results, check:

- [ ] Can I trace every claim to a specific file:line?
- [ ] Are there referenced symbols I haven't read yet?
- [ ] Did the search return enough matches to answer the question, or were there 0 results suggesting a different pattern/name?
- [ ] If the question is about behavior, do I understand the full call chain, or is it cut off?

**If incomplete:** perform follow-up evidence operations to fill gaps. Common follow-up patterns:

- `search-code` returned 0 → try alternate spelling, case-insensitive search, or broader pattern
- `deep-context` referenced a file you haven't read → Apply the `read-files` skill on that file
- Call chain is cut off → Apply the `deep-context` skill on the next layer with a narrower goal
- Callers found but their usage context is unclear → Apply the `read-files` skill with `"section: {caller function}"` on the top 2-3 callers

Continue gathering evidence until you can answer without gaps. There is no fixed iteration limit — stop when the answer is fully evidenced.

---
