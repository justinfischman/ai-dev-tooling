---
name: analyze-and-plan
description: "Plan code changes through delegated exploration, impact analysis, decomposition and validation. Use before non-trivial implementation; never read or write project files directly."
keywords: ["analyze","and","plan"]
dependencies: ["decompose-task", "deep-context", "extract-patterns", "impact-check", "read-files", "validate-plan"]
---

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# Plan a code change

Use available, authorized agent capabilities. Never read, search, or write project files directly; delegate I/O. Before dispatch, honor [the role's tool restrictions](references/client-capabilities.md). Run independent agents in parallel; wait for an output before dispatching an agent that requires it.

1. Clarify the requested change, purpose, scope and constraints.
2. Invoke `deep-context` for the affected area and goal. Request targeted `read-files` follow-ups for gaps.
3. Invoke `impact-check` with the change map and proposed behavior; retain its risk rating and update order.
4. Validate pattern alignment; use `extract-patterns` only if the canonical pattern remains unclear. Require interfaces before implementations, complete types without `Any`, strict contracts, constructor injection, composition and at most three inheritance levels. Account for all implementations, exports, tests and documentation.
5. Invoke `decompose-task`, then `validate-plan`; resolve required revisions before finalizing.
6. Assemble [the implementation plan](templates/implementation-plan.md) and report using [the output contract](templates/role-output.md).

Cite file paths or symbols from gathered evidence, recommend an approach with its tradeoff, and keep the result concise. Include tests, documentation, dependency ordering and breaking-change risks. Do not relax constraints, invent reverse dependencies or add methods only to concrete implementations. Decompose classes with six or more dependencies or multiple responsibilities.

Use the canonical skills listed in `dependencies`; install missing ones before their steps. Named skills do not create native agent APIs.
