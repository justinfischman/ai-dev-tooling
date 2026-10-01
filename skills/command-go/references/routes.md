<!-- Portable skill; edit this capsule directly. -->

# Classification Table

Classify the request using the strongest signal:

| Signal | Examples | Route to |
|---|---|---|
| **DEVLANG XML** | Input contains `<task>`, `<feature>`, `<bug>`, `<change>`, `<context>`, `<refactor>`, `<review>` tags | `devlang-orchestrator` agent |
| **Natural language → DEVLANG** | "quick devlang X", "generate devlang for X", "make a devlang task for X", "devlang this" | `/devlang-quick` |
| **Question** | how does, what is, where is, why does, explain, find X, what calls, what uses, show me how, walk me through | `answer-question` agent |
| **Code change** | add, create, implement, build, write, update, modify, change, fix, patch, remove, delete, rename, move | `/orchestrate-change` |
| **Review** | review, audit, check quality, assess, look over, PR review | `/code-review` |
| **Refactor** | refactor, restructure, reorganize, clean up, extract, split | `/refactor` |
| **Pre-implementation analysis** | plan, analyze before, assess approach, evaluate options, what's the best way to, before I implement | `analyze-and-plan` agent |
| **Project setup/onboarding** | set up AI tooling, create an advisor, initialize project rules, onboard | `project-advisor-generator` agent |
| **Security audit** | security review, audit for vulnerabilities, check security, scan for CVEs | `/security-review` |

When a request is ambiguous between Question and Code change (e.g. "how do I add X"), default to `answer-question` — let the user explicitly ask for the change once they understand the codebase.

---
