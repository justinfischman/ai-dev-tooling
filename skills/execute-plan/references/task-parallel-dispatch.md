## PARALLEL DISPATCH RULE

Multiple Agent tool calls in a single response run simultaneously. This is not optional.

**Self-check before every tier:**
> Does any agent in this tier need the **output** of another agent in this same tier to start?
> - **No** for all pairs → send all as tool calls in this response.
> - **Yes** for a pair → the blocking agent goes in the current tier; the dependent goes in the next tier.

**Default is parallel. Sequential is the exception.**

---
