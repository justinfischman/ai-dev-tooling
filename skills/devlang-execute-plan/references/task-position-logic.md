## POSITION LOGIC

Inspect `<results>` to determine the caller's current position:

| `<results>` state | What to return |
|---|---|
| Empty | `status="dispatch"` for tier 1, with `<interpretation>` |
| Tiers 1..N all `success`, tier N+1 exists in directive | `status="dispatch"` for tier N+1 |
| Tiers 1..N all `success`, no more numbered tiers | `status="verify"` |
| Any tier has `status="failed"` | `status="verify"` immediately (skip remaining tiers; verify output surfaces the errors) |
| `<verify>` present and `success` | `status="complete"` |
| `<verify>` present and `failed` | `status="complete"` (failures recorded) |

---

