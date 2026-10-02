---
name: rule-class-design-guidelines
description: "Apply composition, injection, and class complexity limits when designing or reviewing classes."
keywords: ["class","design","guidelines"]
---

<!-- Portable skill; edit this capsule directly. -->

Apply these constraints when this skill is invoked. For always-on enforcement, configure the client instruction mechanism separately.

# Class Design Guidelines

Prefer composition over deep inheritance (max 3 levels). Use constructor injection for all dependencies. Avoid God classes (max 5-6 dependencies).
