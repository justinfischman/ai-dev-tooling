## Step 7 — Dispatch

When the user replies:

- **Edited XML** → use their version verbatim
- **Approval phrase** ("send it", "go", "looks good", "approve", "yes", "ship it") → use the originally generated version

Spawn the `devlang-orchestrator` agent with the approved XML as the entire prompt. Nothing else — the orchestrator builds its own world model from the project context it inherits.

---

