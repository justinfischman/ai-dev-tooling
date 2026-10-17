<!-- Portable skill; edit this capsule directly. -->

# Step 5: Aggregate Findings

Collect results from all review agents and inline checks. Produce a unified summary:

```
CODE REVIEW SUMMARY

Files Reviewed: {count}
Focus: {criteria}

Findings:
├─ CRITICAL: {count}
├─ WARNING: {count}
└─ INFO: {count}

Files by Status:
├─ Needs Attention: {count}
├─ Has Warnings: {count}
└─ Clean: {count}

Critical Issues:
1. [{file}:{line}] {issue} — {recommendation}
2. ...

Warnings:
1. [{file}:{line}] {issue} — {recommendation}

Pattern Compliance:
├─ Type safety: {X}/{Y} files pass
├─ Error handling: {X}/{Y} files pass
├─ Test coverage: {X}/{Y} files pass
└─ Documentation: {X}/{Y} files pass
```
