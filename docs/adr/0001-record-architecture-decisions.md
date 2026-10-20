# ADR-0001: Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Until this ADR, the decisions that shape this repository lived in `AGENTS.md` prose and in commit
bodies (for example `fdbcf50`, `800253c`, `23b327a`). There was no record of the alternatives
considered or of when a decision replaced an earlier one. `plans/` holds implementation plans, several
of them self-declared historical, so they are not a decision log. `project.devlang` holds requirements,
not rationale.

## Decision

Record significant architecture decisions as numbered Markdown ADRs in `docs/adr/`, using
[0000-template.md](0000-template.md). This adopts the structure used by the reference project
`intake-triage-agent`.

### Lifecycle

- **Proposed**: a draft under discussion, or a design not yet implemented.
- **Accepted**: ratified; the code or process already follows it, or is being changed to follow it.
- **Superseded by ADR-NNNN**: replaced by a later ADR. The old text stays.

**An Accepted ADR is never rewritten.** Dated entries under `Amendments` may add facts. A change
of decision needs a new ADR that names the one it supersedes; only the old ADR's Status line changes.

### Threshold

Write an ADR when a decision:

- changes a property of the whole system (compatibility, security, maintainability, token cost);
- chooses between competing formats, libraries or architectural patterns;
- defines a cross-cutting concern (how harnesses are modelled, how state is stored, how tests are isolated);
- deviates from an existing ADR;
- is expensive to reverse for users of the CLI (for example a state schema or canonical format change).

Routine fixes and additions inside an existing decision need a changelog entry, not an ADR.

### Documentation rule

The ADR index ([README.md](README.md)) is updated in the same change as any ADR. The wider rule that
every change updates the affected documents is in [../README.md](../README.md).

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Keep decisions in `AGENTS.md` | AGENTS.md states current policy for authors; it cannot show history, alternatives or supersession. |
| Commit bodies only | Not discoverable, no structure; already insufficient (decisions from 20+ commits had to be reconstructed). |
| Wiki or external tracker | Drifts from the code and is not reviewed with it. |
| Extend `plans/` | Plans describe work to do and become historical; they do not record why a choice was made. |

## Rationale

ADRs are versioned with the code, reviewed in the same change, and need no tooling. The reference
project already uses this format, so the conventions carry over.

## Consequences

### Positive

- The reason for a design is findable and the history of reversals is explicit.
- New contributors and agents have one place to check before reopening a settled question.

### Negative / Accepted Trade-offs

- Each significant decision costs writing time.
- An index that is not updated drifts from the files.

### Mitigations

- The threshold above keeps ADRs for decisions that matter.
- Index freshness is a documentation-rule item; automated checking is tracked in
  [plans/docs-overhaul-survey.md](../../plans/docs-overhaul-survey.md) (section 5) and is not yet implemented.

## Implementation Notes

- ADRs 0002 to 0011 were written retroactively on 2026-10-20 from `AGENTS.md`, the source and the git
  history; their Status is Accepted because the code already follows them. The dates inside them are
  commit dates, not the writing date.
- ADR-0012 is Proposed and describes work that is not implemented.
