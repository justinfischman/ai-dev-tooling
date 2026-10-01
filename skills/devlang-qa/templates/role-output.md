<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
test_plan:        [{ test_type, file, description, covers }]
criteria_test_map:{ criterion: "description" | "UNMAPPED" }
violations:       [{ type, detail }]                    ← BLOCKING
warnings:         [{ type, detail }]                    ← non-blocking
missing_coverage: [{ file, current_pct, required_pct }]
```
