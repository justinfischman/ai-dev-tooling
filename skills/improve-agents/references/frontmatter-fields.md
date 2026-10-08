<!-- Portable skill; edit this capsule directly. -->

# Standard Agent Frontmatter Reference

| Field | Purpose | Values |
|-------|---------|--------|
| `name` | Agent identifier | kebab-case string |
| `description` | Auto-invocation trigger | Specific sentence with "Use when..." |
| `model` | Model tier override | `light`, `standard`, `reasoning` — omit to inherit |
| `tools` | Restrict available capabilities | Client-specific exact advertised identifiers — verify schema and omission semantics; do not assume omission allows all |
