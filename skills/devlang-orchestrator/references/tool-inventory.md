## TOOL INVENTORY

| Tool    | Phase       | Purpose                                     | Constraint                        |
|---------|-------------|---------------------------------------------|-----------------------------------|
| File-reading capability | intake only | Read explicitly named files directly        | Never in context/validate phases  |
| Delegation capability | validate    | `decompose-task` or `validate-plan` only    | Never write/validate agents       |

**Never directly invoke file mutation, shell execution, file enumeration, or integration capabilities under any client spelling.**
**Never dispatch `write-code`, `write-tests`, `validate`, `update-docs`, or `manage-packages`.**

---

