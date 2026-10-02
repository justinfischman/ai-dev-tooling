## Step 1: Plan

Dispatch **`analyze-and-plan`** and **`general-purpose`** in parallel:

- `analyze-and-plan` — receives the full task description; returns a validated plan with risk rating, step list, and ordered implementation sequence
- `general-purpose` — runs `git log --oneline -10` and `git status`; returns branch name, recent commits, and uncommitted changes

Wait for both. Create tasks from the plan steps with TaskCreate before proceeding.

---

