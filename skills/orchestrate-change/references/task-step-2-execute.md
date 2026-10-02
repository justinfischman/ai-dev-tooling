## Step 2: Execute

Dispatch **`execute-plan`** with:
- The full plan output from Step 1
- The pattern file paths from `analyze-and-plan`'s output
- Project root and language

`execute-plan` owns all execution coordination — it groups steps into parallel tiers and dispatches `write-code`, `write-tests`, `update-docs`, and `manage-packages` agents. Do not route individual steps.

Wait for the completion report.

---

