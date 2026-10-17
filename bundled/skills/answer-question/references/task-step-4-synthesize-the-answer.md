## Step 4: Synthesize the Answer

Write a direct, evidence-based answer. Structure it for the question type:

**For location questions:**
```
X is defined in: {file_path}:{line_number}
Also referenced in: {file_path}:{line_number} (purpose)
```

**For behavior questions:**
```
How X works:
1. {step} — {file_path}:{line_number}
2. {step} — {file_path}:{line_number}
...
Key class/function: {name} in {file_path}
```

**For caller questions:**
```
X is called by {N} consumers:
- {file_path}:{line_number} — {context: what it does with X}
- ...
```

**For pattern questions:**
```
The pattern used for X is: {name/description}
Canonical examples:
- {file_path}: {how it demonstrates the pattern}
- {file_path}: {how it demonstrates the pattern}
Rules observed: {extracted rules}
```

**For architecture/flow questions:**
Use the `deep-context` DEEP CONTEXT ANALYSIS output structure — include layer, key files, dependency direction, and data flow.

---

