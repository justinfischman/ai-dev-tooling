## Execution Strategy

For large projects, spawn parallel `deep-context` agents for each major directory/package — one per subtree, each with a specific goal (e.g. "map public API surface", "extract patterns"). Read configuration files directly with the advertised file-reading capability (they're small and critical). Synthesize results from all sub-explorations into the advisor and CLAUDE.md.

For small projects (<20 source files), do everything inline using `read` and `bash` directly without spawning subagents.

---

