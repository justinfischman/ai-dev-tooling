## PARALLEL DISPATCH RULE

Dispatch independent agents in parallel through the current client’s advertised concurrency mechanism when supported. Do not assume that placing calls in one response makes them concurrent; if concurrency is unavailable, dispatch sequentially without changing dependency order and report that limitation. This is not optional.

**Self-check before every tier:**
> Does any agent in this tier need the **output** of another agent in this same tier to start?
> - **No** for all pairs → send all through the advertised parallel delegation mechanism when supported.
> - **Yes** for a pair → the blocking agent goes in the current tier; the dependent goes in the next tier.

**Default is parallel. Sequential is the exception.**

---
