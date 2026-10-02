<!-- Portable skill; edit this capsule directly. -->

# Step 3: Evaluate Each Agent

Evaluate each agent against standard criteria:

- **Description**: Is it a complete sentence with specific triggers ("Use when...", "Use before...")? Not vague?
- **Domain rules**: Does the agent own the rules for its domain? Are rules missing or duplicated from elsewhere?
- **Tool declaration**: Are tools restricted to what the agent actually needs?
- **Scope**: Does the agent do one thing? If it touches 3+ domains, should it be split?
- **Output format**: Is the return format documented so callers know what to expect?
- **Model assignment**: Lightweight model for simple formatting/auditing, standard model (default) for analysis, reasoning model for complex architectural tasks.
