---
name: evidence-notes
description: Turn observations into verifiable evidence notes.
keywords:
  - evidence
  - notes
input_schema:
  type: object
  properties:
    observations:
      type: string
      description: Claims or observations to organize.
    sources:
      type: string
      description: Source locations for each claim.
  required:
    - observations
rules: [skill-execution]
metadata:
  opencode/autoinvoke: false
---

# Record evidence notes

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Collect the observation and its file, symbol, document section, or tool-result source.
2. Check whether the source directly supports the claim; label any inference and explain the connecting evidence.
3. Record the claim, source location, scope, and unresolved evidence. Avoid copying secrets or unrelated private content.
4. Group related notes and flag contradictions or stale sources.

## Output

Concise notes separating verified observations, inferences, and unknowns.

Apply `skill-execution` for direct execution or unmet work requests. Resolve resources relative to this capsule.


## Work requirements

Inspect supplied observations and their sources, check claim support, and organize verified evidence, inferences, and gaps. Additional source reads are needed only where the supplied evidence is insufficient.
