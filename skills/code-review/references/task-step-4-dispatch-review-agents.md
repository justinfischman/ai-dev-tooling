## Step 4: Dispatch Review Agents

**Python files** — dispatch one `review-python-file` per file, all in parallel:
- Pass: file path and focus (if specified)
- Returns: static analysis results, checklist findings, severity counts

**TypeScript/TSX files** — dispatch one `review-react-component` per file, all in parallel:
- Pass: file path and focus (if specified)
- Returns: static analysis results, checklist findings, severity counts

Wait for all dispatched agents before proceeding.

**Config/YAML files** — check inline:
- No hardcoded secrets or credentials
- Resource sizing and limits are appropriate
- Environment variables are documented
- IAM permissions follow least privilege

**Test files** — check inline:
- Tests are behavior-based, not implementation-based
- No `# type: ignore`, no skipped tests without explanation
- Adequate coverage of edge cases and error paths

