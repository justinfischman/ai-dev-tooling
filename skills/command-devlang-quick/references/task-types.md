<!-- Portable skill; edit this capsule directly. -->

# Step 2 — Classify task type

Pick the **single strongest signal**:

| Signal in description | DEVLANG type | Key attributes |
|---|---|---|
| Add, create, implement, build, new functionality | `<feature>` | `id`, `priority=(critical\|high\|medium\|low)` |
| Broken, wrong, error, crash, not working, failing | `<bug>` | `id`, `severity=(critical\|high\|medium\|low)`, `regression=(true\|false)` |
| Rename, restructure, reorganize, extract, clean up, split | `<refactor>` | `id`, `scope` |
| Modify, update, change, adjust existing behavior | `<change>` | `id`, `type=(additive\|modification\|removal\|refactor)` |
| How, what, where, explain, understand, find, walk me through | `<question>` | `about=(architecture\|code\|approach\|tradeoff\|explanation)` |
| Review, audit, check quality, look over, assess | `<review>` | `type=(security\|performance\|style\|architecture\|logic\|full)` |

---
