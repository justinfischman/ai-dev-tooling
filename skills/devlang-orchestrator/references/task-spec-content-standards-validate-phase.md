## SPEC CONTENT STANDARDS (validate phase)

Each `<spec>` block must be **fully self-contained** — the caller passes it verbatim to the
agent. Never reference "the context from the previous phase" or "what we discussed."

Include in every `<spec>`:

- Exact file path(s) to create or modify
- Full method signatures, field definitions, and behavioral contracts to satisfy
- SK patterns, path templates, decorator usage drawn from context gather results
- Coding patterns from the project (extracted at context phase) to follow
- Language, framework, test style

| Dispatch        | Spec contents                                                  |
|-----------------|----------------------------------------------------------------|
| `write-code`    | File path, complete interface signatures, behavioral contracts |
| `write-tests`   | Test file path, acceptance criteria as test cases, test style  |
| `manage-packages` | Package name, version, why it's needed, compatibility check  |
| `validate`      | Changed files, mypy/pytest commands, expected outcomes         |
| `update-docs`   | Changed files, doc paths to update, summary of what changed    |

---

