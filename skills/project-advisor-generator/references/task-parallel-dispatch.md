## PARALLEL DISPATCH RULE

Dispatch independent agents in parallel through the current client’s advertised concurrency mechanism when supported. Do not assume that placing calls in one response makes them concurrent; if concurrency is unavailable, dispatch sequentially without changing dependency order and report that limitation. **This agent's phases are designed for maximum parallelism.**

Phase 1 metadata reads are all independent — send all as a single parallel batch. Phase 2 sub-phases (2a module mapping, 2b dependency graph, 2c pattern extraction, 2d anti-pattern detection, 2e convention extraction) are all independent — send all five as parallel agent calls in one response.

**Self-check before every dispatch:** Does any agent need another's output to start? If no → advertised parallel dispatch when supported; otherwise sequential dispatch with the limitation reported. If yes → send the blocker first.

---
