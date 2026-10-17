## Step 2: Gather evidence with task skills

The consuming actor executes these read-only procedures itself. Applying a skill is not spawning an actor, and must never recursively invoke the question-answering actor.

1. For location questions, apply `search-code` to the symbol, likely import path, and reasonable alternate names.
2. For behavior or architecture questions, apply `deep-context` to the bounded file/module and the exact question.
3. For caller/consumer questions, apply `trace-dependencies` upstream and verify symbol/import matches with `search-code`.
4. For conventions, locate 3–5 representative files, then apply `extract-patterns` to those examples.
5. For signatures or content, locate the symbol, then apply `read-files` with the exact export/signature/section goal.
6. For why questions, read the implementation and nearby comments/tests; separate observed behavior from inferred intent.

Independent read-only searches may run in parallel when supported. Searches depending on a discovered path wait for that result. Structural graph investigation is optional bounded evidence work. The acting agent selects permitted source or graph investigation and suitable collaborators; graph results never substitute for required source verification.
