Use only fields supported by the target client’s configuration schema. Fill tool restrictions with exact advertised identifiers for the intended capabilities; the placeholders below are not callable names. If tools are wrapped, preserve their execution boundary.

<!-- Portable skill; edit this capsule directly. -->

# Creating a new agent

Create `agents/{name}.md` following standard agent structure:

```markdown
---
name: {name}
description: >
  {When and why to use this agent — be specific about triggers.
  Use when X, before Y, after Z.}
model: {light | standard | reasoning — omit to inherit}
tools:
  - {tool1}
  - {tool2}
---

You are {role}. Your job: {single sentence purpose}.

## When Invoked

{What context do you expect? What should you do first?}

## Process

### Step 1: {First action}
...

## Output Format

{Example of what you return}

## Domain Rules

- {constraint or quality gate 1}
- {constraint or quality gate 2}
```
