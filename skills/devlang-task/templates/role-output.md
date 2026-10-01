<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
execution_steps: [{
  step_number:  int,
  type:         create|modify|delete|test|config,
  file:         path,
  description:  precise change description,
  depends_on:   [step_numbers],
  agent_focus:  [relevant agent names],
  assumed:      bool,
  assumption:   string  (if assumed=true)
}]
dependency_graph:     step ordering
estimated_complexity: low|medium|high
ambiguities:          [{ item, assumption_made | clarification_needed }]
```
