# src/models

Domain objects: each owns its state and the behavior that uses it.

| File | Owns |
|---|---|
| `config-file.ts`, `config-file-template.ts`, `config-file-directive-evaluator.ts`, `directive-evaluator.ts` | The template engine: references, literals, boolean expressions and directives (`BooleanExpressionTemplate` evaluates a profile `when`). |
| `agentic-dev-item-file.ts`, `agentic-dev-item.ts` | A canonical definition document, and an installable item with its resources and dependency snapshot. |
| `harness-file.ts`, `harness.ts` | A loaded profile and its kind-independent sections (scopes, tools, usage). |
| `path-template.ts` | Path and text templates with a fixed set of variables, and the per-scope path mapper. |
| `transform-model.ts` | The one in-memory form of a profile's transforms: `ProfileModel`, `ResolvedEntry` (base, ordered variants, coverage), output and index specs, and `CoverageField` (a contract field and its values, with `names` evaluating a variant's `when` and `mentionedBy`). It holds no schema parsing; `src/lib/coverage-derivation.ts` builds the coverage fields from a kind contract. |
