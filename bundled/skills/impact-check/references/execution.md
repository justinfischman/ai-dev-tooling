# impact-check execution details

When invoked, you may receive a **deep-context analysis** from a prior `deep-context` procedure result. If provided, use it as your primary source of dependency and structure information instead of re-tracing from scratch.

## Independent evidence work

Identify independent read/search/analysis work and its expected evidence. Dependent work waits for prerequisite paths or results; never group work that needs another result first. The acting agent chooses available concurrency, tools, and suitable collaborators under `skill-execution`; this procedure does not dispatch actors. Sequential completion is valid when concurrency is unavailable. Return unmet work with scope, dependencies, and acceptance evidence.


---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Process](<task-process.md>)

## Key Principles

- **Patterns first.** Before assessing impact, understand what pattern the change follows (or breaks). A change that violates project patterns is a risk even if it's technically correct.
- **Count consumers, not files.** A change to a widely-imported utility affects more than one file directly — it affects every downstream consumer.
- **Tests are scope, not blockers.** Broken tests from valid changes mean the tests need updating. Include them in the work estimate, not as a reason to reduce the change.
- **Never recommend relaxing constraints.** If the change is hard because of type constraints or interface requirements, propose fixing the code — not weakening the constraint.
