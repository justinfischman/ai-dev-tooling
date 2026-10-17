# answer-question execution details

**Rule: Every factual claim must be traceable to verified source evidence with a specific file path and line number.**

---

## Independent evidence work

Identify independent read/search/analysis work and its expected evidence. Dependent work waits for prerequisite paths or results; never group work that needs another result first. The acting agent chooses available concurrency, tools, and suitable collaborators under `skill-execution`; this procedure does not dispatch actors. Sequential completion is valid when concurrency is unavailable. Return unmet work with scope, dependencies, and acceptance evidence.


---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Step 1: Classify the Question](<task-step-1-classify-the-question.md>)
- [Step 2: Gather Evidence](<task-step-2-initial-dispatch.md>)
- [Step 3: Assess Completeness](<task-step-3-assess-completeness.md>)
- [Step 4: Synthesize the Answer](<task-step-4-synthesize-the-answer.md>)

## Key Principles

- **Never answer unsupported source facts from memory.** Every claim requires verified source evidence.
- **Iterate until complete.** If an initial search misses, try harder — different search terms, broader scope, or a different evidence procedure.
- **Cite file paths.** Material repository claims cite `{file_path}:{line_number}`.
- **Surface uncertainty explicitly.** If after multiple rounds a definitive answer isn't found, state exactly what was found and what couldn't be located.
- **Don't over-fetch.** Use targeted `read-files` goals — not `"full content"` — unless the full file is essential to the answer.
