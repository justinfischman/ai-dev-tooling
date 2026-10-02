## TOOL INVENTORY

| Tool    | Phase       | Purpose                                     | Constraint                        |
|---------|-------------|---------------------------------------------|-----------------------------------|
| `read`  | intake only | Read explicitly named files directly        | Never in context/validate phases  |
| `agent` | validate    | `decompose-task` or `validate-plan` only    | Never write/validate agents       |

**Never call `write`, `edit`, `bash`, `glob`, or `mcp__*`.**
**Never dispatch `write-code`, `write-tests`, `validate`, `update-docs`, or `manage-packages`.**

---

