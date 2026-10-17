# Execution progress procedure

Consume supplied plan and returned work results; derive next requests without choosing actors or invoking tools. An executing actor provides missing source/implementation/check results within its boundaries. A coordinator can therefore apply this skill without direct project I/O, while an equipped writer can fulfil a ready request itself.

Inputs: validated plan, canonical pattern evidence, repository root, language and accumulated request results.

Apply the phase references in order: [parse plan](<task-step-1-read-and-parse-the-plan.md>), [dependency tiers](<task-step-2-build-dependency-tiers.md>), [ready requests](<task-step-3-dispatch-each-tier-in-parallel.md>), then verification and [report](<task-step-5-report.md>). Preserve [readiness rules](<task-parallel-dispatch.md>).

After implementation results are accepted, require validation work with the changed paths, original plan acceptance, mandatory checks and expected evidence. A completion label never replaces artifact inspection and actual outcomes. Return blocked or failed progress precisely, without choosing a fixed executor.
