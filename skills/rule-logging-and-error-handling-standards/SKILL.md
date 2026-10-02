---
name: rule-logging-and-error-handling-standards
description: "Apply structured logging and exception handling requirements when writing or reviewing production code."
keywords: ["logging","and","error","handling","standards"]
---

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Logging And Error Handling Standards

Use structured logging (`extra={}`). Never use bare `except:`. Never print in production code.
