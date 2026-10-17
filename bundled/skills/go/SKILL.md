---
name: go
description: Convert a user request into an ordered selection of task procedures.
keywords:
  - routing
  - intent
  - workflow
dependencies: &a1
  - analyze-and-plan
  - code-review
  - devlang
  - orchestrate-change
  - refactor
  - answer-question
  - project-advisor-generator
  - veracode-compliance
input_schema:
  type: object
  properties:
    request:
      type: string
      description: Original user request with intent and authorization.
    context:
      type: string
      description: Relevant repository and conversation context.
  required:
    - request
skills: *a1
rules:
  - skill-execution
metadata:
  opencode/autoinvoke: false
---

# Route a task by intent

## Input

Provide the task and target scope with acceptance criteria and constraints.

## Procedure

1. Extract the intended outcome, explicit action authorization, target, and constraints. Distinguish explanation, planning, change, review, refactoring, agent authoring, and DEVLANG conversion.
2. Use [the route table](references/routes.md) to select the relevant procedures and required operations. Skills supply procedures; actors execute them with their permitted tools.
3. Separate multiple intents and order them by dependencies. Complete investigation needed by a change before implementation; preserve all requested outcomes.
4. Return the selected skill IDs, complete inputs, scope, required operations and dependency order as neutral work requests. The applying actor can perform authorized work or choose equipped executors; consume returned evidence to report actual outcomes.
5. Report fulfilled outcomes and remaining work. Ask for a missing essential input only when it prevents progress.

## Output

A task route and completed outcomes or a concrete blocking input; do not substitute classification for requested execution.

Apply `skill-execution`: perform permitted steps through the equipped actor, or return neutral work requests for unmet operations. The actor chooses available tools and executors; the skill does not select them. Resolve owned resources relative to this capsule.
