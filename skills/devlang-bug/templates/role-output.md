<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
root_cause_analysis:  { cause_type, explanation, location }
fix_plan:             [{ file, change_description, justification }]
regression_test_spec: { description, reproduces_steps, file_location }
blast_radius:         [{ file, risk_level, detail }]
violations:           [{ type, detail }]   ← BLOCKING
warnings:             [{ type, detail }]   ← non-blocking
```
