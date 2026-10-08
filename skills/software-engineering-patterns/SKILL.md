---
name: software-engineering-patterns
description: "Reference for software engineering design patterns and principles — creational, structural, behavioral patterns with Python examples, anti-patterns, and a pattern selection guide."
keywords: ["architecture","patterns","solid"]
---

<!-- Portable skill; edit this capsule directly. -->

Treat the user’s request (or `$ARGUMENTS` when supplied by the client) as the task. Role names are responsibilities, not client APIs. Use permitted resource access for references; delegate all I/O when the procedure forbids direct file tools.

Discover required capabilities in the current tool definitions or the client’s supported discovery mechanism. Invoke only exact advertised identifiers, schemas, and calling conventions, including required execution wrappers; never invent names, normalize punctuation, or construct prefixes. Server names identify connections, not callable tools; installation/configuration does not prove availability. Operation labels are capability hints; client-specific examples apply only when the catalog matches. Preserve role restrictions across aliases: discovery grants no permission or direct I/O rights. For missing optional capabilities, use authorized alternatives and report limitations; for essential ones, explain the dependency and continue only independent work. Resolve resources relative to this installed capsule.

# software engineering patterns

Select a design pattern by the problem it solves and check the tradeoffs.

Read [the relevant standards](references/standards.md) when evaluating or changing this aspect of a project. Apply the rules to the requested scope; examples illustrate patterns and require adaptation.
