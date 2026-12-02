# Generic render transforms: working record

Archive of the design, plan and handoff for the generic render transforms refactor (complete, 2026-12-02). They are a historical record, not current documentation: the current behavior is in [../harness-transforms.md](../harness-transforms.md) and [ADR-0023](../adr/0023-generic-render-transforms.md).

| File | What it is |
|---|---|
| `generic-transforms-design.md` | The design and its binding decisions. Its sink name `opencodeConfig` is invalid; the corrected example is in `../harness-transforms.md`. |
| `generic-transforms-plan.md` | The phased plan. Section 11 is the status table. Its shas refer to the pre-squash history. |
| `generic-transforms-handoff.md` | The takeover guide, briefs and gate procedure. The STATUS block at the top is the final state. |
| `generic-transforms-support/` | Gate scripts (`baseline.sh`, `gate-diff.sh`) and `phase8-opencode.diff`, the approved opencode output diff. |

Paths written inside these files (for example `docs/generic-transforms-plan.md`) are the locations at the time they were written; the files now live in this folder. The scripts also expect their outputs under `/tmp/adt-gt`, which is not kept.
