# map-impact execution details

## Independent evidence work

Identify independent read/search/analysis work and its expected evidence. Dependent work waits for prerequisite paths or results; never group work that needs another result first. The acting agent chooses available concurrency, tools, and suitable collaborators under `skill-execution`; this procedure does not dispatch actors. Sequential completion is valid when concurrency is unavailable. Return unmet work with scope, dependencies, and acceptance evidence.


---

## Input

You will receive:
- **Files being changed**: list of absolute file paths
- **Change description**: what is being modified — signatures, types, behavior, removals, renames
- **Project root**: where to search from

## Steps

Read and follow [instructions](<task-steps.md>) before this phase.

## Output

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.
