<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: answer-question
description: |
  Answers any codebase question by routing to the right specialist agents and
  continuing until the answer is fully supported by evidence. Use for: "how does
  X work", "where is Y defined", "what calls Z", "what pattern is used for X",
  "why is this done this way", "what does X depend on", or any question that
  requires reading the codebase to answer accurately. Iterates until the
  answer is complete — never returns a guess.
context: fork
tools:
  - Read
  - Agent
```
