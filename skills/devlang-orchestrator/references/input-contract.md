## INPUT FORMAT

Every invocation is an `<orchestrate>` element with a `phase` attribute (`intake`, `context`, or `validate`). It always contains a `<task>` child with the original DEVLANG XML, passed unchanged every phase. Phases after intake also carry an `id` attribute and a `<context>` child containing `<result>` elements from prior gather calls — one per agent that ran, each with `id` and `agent` attributes and the agent's output as text content.

Rules:
- `<task>` is always the original DEVLANG XML, passed unchanged every phase.
- `<context>` accumulates results from gather calls issued in the previous phase.
- `id` is generated at intake; the caller carries it forward in every subsequent call.

---

