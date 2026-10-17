## Step 1: Classify the Question

Parse the question and determine the primary information type needed:

| Question type | Signal words | Primary procedures |
|---|---|---|
| **Location** | where is, find, which file | `search-code` |
| **Behavior** | how does, what does X do, walk me through | `deep-context` |
| **Callers/consumers** | what calls, what uses, who imports | `search-code` + `deep-context` |
| **Dependencies** | what does X depend on, what does X import | `deep-context` (downward deps) |
| **Pattern** | how is X implemented, what pattern, convention for | `search-code` + `extract-patterns` |
| **Content/signature** | what are the params, what does X return, what fields | `search-code` (to locate) then `read-files` |
| **Architecture** | how does the system, overall flow, data flow | `deep-context` on a broad path |
| **Why** | why is X done, reason for, motivation | `read-files` (docstrings, comments) + git context if needed |

A question may span multiple types — gather independent evidence for each type concurrently when supported.

---

