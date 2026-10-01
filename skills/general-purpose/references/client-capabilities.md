<!-- Portable skill; edit this capsule directly. -->

# Original client metadata

These declarations describe the original role. They do not install tools, select a client model, or grant permissions. Respect the original tool restrictions when applying the role.

```yaml
name: general-purpose
description: >
  General-purpose fallback agent for any task that does not clearly match a specialized
  agent. Use when: the request spans multiple domains, no other agent fits cleanly, you
  need broad codebase exploration without a specific target, the task is open-ended or
  ambiguous, or something seems off and you are not sure where to route it. Has access
  to all tools and will determine the best approach independently. When in doubt, route
  here rather than forcing a poor specialist fit.
context: fork
```
