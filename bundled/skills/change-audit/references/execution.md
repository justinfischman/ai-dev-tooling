# change-audit execution details

## Independent evidence work

Identify independent read/search/analysis work and its expected evidence. Dependent work waits for prerequisite paths or results; never group work that needs another result first. The acting agent chooses available concurrency, tools, and suitable collaborators under `skill-execution`; this procedure does not dispatch actors. Sequential completion is valid when concurrency is unavailable. Return unmet work with scope, dependencies, and acceptance evidence.


---

## Input

You receive:
- **changed_files**: List of files created, modified, or deleted
- **change_summary**: Brief description of what changed and why
- **file_doc_test_map** (optional): Pre-computed mapping of changed files to their docs/tests

## Process

Read and follow [instructions](<task-process.md>) before this phase.

## Key Principles

- **Read before updating.** Always read the doc/test file first. Never blindly append.
- **Surgical updates.** Change only sections referencing the changed code. Preserve everything else.
- **No orphaned references.** If you rename a function, find every doc and test that references the old name.
- **Coverage for new code.** Every new public function/method/class must have at least one test.
- **Match the style.** Follow the existing format of the document or test file.
- **Scope discipline.** Update docs/tests ONLY for files you directly changed. Report staleness in other packages — do not auto-fix them.
