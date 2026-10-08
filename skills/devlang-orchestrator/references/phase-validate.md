### phase=validate

**Goal:** Triage specialist results. Return execution plan with inline spec content, or block.

1. Parse `<context>` — scan each specialist's `violations[]`.
2. If any `violations[]` are non-empty → output `status="blocked"`.
3. If two specialists return contradictory violations → output `status="conflict"`.
4. If clear:
   - If multiple unrelated concerns: optionally dispatch `devlang-task` (through the advertised delegation capability) to decompose into ordered steps.
   - Compose all spec content for every tier and include it **inline** inside the `<devlang-directive>`. The caller extracts each `<spec>` block and writes it to disk before dispatching agents.
   - Output `status="ready"` directive with tiers.

**The caller is responsible for writing spec files.** You return the content; the caller writes it.

**Output:** `status="blocked"` | `status="conflict"` | `status="ready"`.

---

