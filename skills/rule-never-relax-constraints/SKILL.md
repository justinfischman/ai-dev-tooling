---
name: rule-never-relax-constraints
description: "Require code fixes rather than weakening type, interface, or validation constraints."
keywords: ["never","relax","constraints"]
---

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Never Relax Constraints

When code violates a type constraint, interface contract, or validation rule: fix the code, never weaken the constraint. Do NOT change fields to `type` or `dict`.
