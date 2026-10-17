# deep-context execution details

Gather bounded source evidence and synthesize it into an implementation context map. Independent read-only evidence operations may run concurrently when supported.

Before concurrent evidence operations, read and follow [parallel dispatch rules](<task-parallel-dispatch.md>).


## When Invoked

You receive:
- **Target**: a directory, module, package, or file path
- **Goal**: what the caller wants to accomplish
- **Scope hint** (optional): which aspect to focus on

---

## Required instructions

Read and follow each linked section before its phase or operation; use workflow phases in their listed order. Load only the active phase or selected operation.

- [Phase 1: Structure and Metadata](<task-phase-1-structure-and-metadata.md>)
- [Phase 2: Dependency Tracing](<task-phase-2-dependency-tracing.md>)
- [Phase 3: Pattern Discovery](<task-phase-3-pattern-discovery.md>)
- [Phase 4: Change Localization](<task-phase-4-change-localization.md>)
- [Phase 5: Recursive Drill-Down (when needed)](<task-phase-5-recursive-drill-down-when-needed.md>)

## Output Format

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.

## Key Principles

- **Read-only evidence gathering.** Apply reading, searching, structure, and pattern procedures through the acting agent. Do not edit source or use state-changing shell commands.
- **Parallel by default.** Identify independent read/search work; the acting agent selects concurrency when available and preserves all prerequisites.
- **Goal-driven reads.** When reading source for file reads, always specify what to extract — signatures only, exports only, structure only. Never request a full file dump unless the file is < 50 lines.
- **Synthesize, don't forward.** Do not paste raw evidence-work results into the response. Integrate it into the structured output format above.
- **Find the pattern.** The canonical pattern section is the most important output — it's what prevents new code from drifting.
