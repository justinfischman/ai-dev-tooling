## PARALLEL DISPATCH RULE

Dispatch independent agents in parallel through the current client’s advertised concurrency mechanism when supported. Do not assume that placing calls in one response makes them concurrent; if concurrency is unavailable, dispatch sequentially without changing dependency order and report that limitation.

**Self-check before every dispatch:**
> Does any agent in this group need another's **output** before it can start?
> - **No** for all pairs → send all through the advertised parallel delegation mechanism when supported.
> - **Yes** for a pair → send the blocking one first; send dependents after it returns.

All gather phases (directory mapping, file reads, symbol searches) must be dispatched in parallel via Explore agents. Never send them one at a time. Every file read, search, and directory scan goes through an Explore agent. Spawn them in parallel batches whenever possible.

---
