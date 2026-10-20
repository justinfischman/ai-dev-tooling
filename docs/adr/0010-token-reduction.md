# ADR-0010: Token reduction: on-demand skills, contract-free always-on rules, usage report

- **Status:** Accepted
- **Date:** 2026-10-20
- **Authors:** Justin Fischman

---

## Context and Problem Statement

Every model call re-sends the whole transcript, and whatever is installed as always-on text is part of
every call. Agents preloaded every dependency skill, and always-on rules repeated boilerplate and their
own contracts. Commits `d8ab636`, `9186e43`, `ecfc623` (all 2026-10-19 and 2026-10-20) address this.

## Decision

1. **On-demand skills.** An agent's dependency skills are loaded on demand unless the agent opts in with
   `preloadSkills`. Each entry must be a declared skill dependency (checked in `src/lib/source.ts`); each
   harness maps the field or ignores it (the Claude Code profile maps `skills: $agent.preloadSkills`).
2. **Contract-free always-on rules.** Rule profiles set `embedContract: false` ([ADR-0006](0006-native-output-is-generated.md))
   and bundled rules do not repeat shared boilerplate; long reference content moves into a rule reference.
3. **Context-discipline rules.** Two always-on rules, `rule-compact-context-at-phase-boundaries` and
   `rule-bounded-context-reads`, shape agent behavior.
4. **Measurement.** The `usage` command reports context growth for any harness whose profile has a `usage`
   block describing its transcript sources and token field paths. The reader is generic; paths live in the profile.
5. Skills that should be offered to the model without a user command set `invocation.alwaysInPrompt` (`723381a`);
   what a harness does with it is profile data.

## Alternatives Considered

| Alternative | Evaluation |
|---|---|
| Preload everything | Simple; the cost is paid on every call. |
| Compress text automatically | Lossy and hard to verify. |
| Harness-specific usage readers | Rejected by [ADR-0002](0002-harness-agnostic-core.md). |

## Rationale

Loading procedures only when needed and keeping always-on text small reduce re-sent tokens; the usage
report makes the effect observable.

## Consequences

### Positive

- Smaller always-on instructions; the `d8ab636` scratch pilot of the agent closure measured always-on rule text falling from 24 KB to 7.3 KB (commit message figure, not re-measured here).

### Negative / Accepted Trade-offs

- A skill is not in context until the agent decides to load it; a harness without on-demand loading may behave differently.

### Mitigations

- `preloadSkills` opts specific skills back in.

## Implementation Notes

`src/lib/usage.ts`, `src/cli.ts` (`usage`), `src/types.ts` (`UsageProfile`), `src/lib/source.ts`, `src/harnesses/*.yaml`.
