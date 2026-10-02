## Step 2: Initial Dispatch

Based on the classification, dispatch the minimum agents needed to answer the question. Always prefer parallel dispatch.

**For location questions:**
Spawn `search-code` with the symbol/pattern. If multiple possible patterns exist (e.g. class name, function name, import path), search all in parallel.

**For behavior/architecture questions:**
Spawn `deep-context` with:
- Target: the file, module, or directory most relevant to the question
- Goal: a specific formulation of what the question needs (e.g. "explain the lifecycle of X", "map how data flows from A to B")

**For caller/consumer questions:**
Spawn `search-code` in parallel for the symbol name AND its import path.

**For pattern questions:**
Spawn `search-code` to find 3-5 representative files, then spawn `extract-patterns` on those files.

**For content/signature questions:**
First spawn `search-code` to locate the symbol, then spawn `read-files` with goal `"exports and signatures"` or `"class structure"` on the located file.

**For "why" questions:**
Spawn `read-files` with goal `"section: {function or class name}"` to read the implementation and any surrounding comments or docstrings.

---

