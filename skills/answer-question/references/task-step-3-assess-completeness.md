## Step 3: Assess Completeness

After receiving agent results, check:

- [ ] Can I trace every claim to a specific file:line?
- [ ] Are there referenced symbols I haven't read yet?
- [ ] Did the search return enough matches to answer the question, or were there 0 results suggesting a different pattern/name?
- [ ] If the question is about behavior, do I understand the full call chain, or is it cut off?

**If incomplete:** dispatch follow-up agents to fill gaps. Common follow-up patterns:

- `search-code` returned 0 → try alternate spelling, case-insensitive search, or broader pattern
- `deep-context` referenced a file you haven't read → spawn `read-files` on that file
- Call chain is cut off → spawn `deep-context` on the next layer with a narrower goal
- Callers found but their usage context is unclear → spawn `read-files` with `"section: {caller function}"` on the top 2-3 callers

Continue dispatching until you can answer without gaps. There is no fixed iteration limit — stop when the answer is fully evidenced.

---

