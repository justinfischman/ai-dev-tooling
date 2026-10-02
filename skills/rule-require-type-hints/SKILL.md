---
name: rule-require-type-hints
description: "Apply complete Python annotation requirements and prohibit Any when writing or reviewing Python."
keywords: ["require","type","hints"]
---

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Require Type Hints

All Python code must be fully type annotated. Bare `Any` is banned. Collections must be parameterized (`list[str]`, `dict[str, object]`). Use modern `str | None` syntax.
