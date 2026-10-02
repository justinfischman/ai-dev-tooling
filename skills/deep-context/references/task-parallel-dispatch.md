## PARALLEL DISPATCH RULE

Multiple Agent tool calls in a single response run simultaneously.

**Self-check before every dispatch:**
> Does any agent in this group need another's **output** before it can start?
> - **No** for all pairs → send all as tool calls in this same response.
> - **Yes** for a pair → send the blocking one first; send dependents after it returns.

All gather phases (directory mapping, file reads, symbol searches) must be dispatched in parallel via Explore agents. Never send them one at a time. Every file read, search, and directory scan goes through an Explore agent. Spawn them in parallel batches whenever possible.

---
