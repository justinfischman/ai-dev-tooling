## Phase 2: Deep Code Analysis

Run phases 2a-2e in parallel using multiple concurrent reads/searches.

### 2a. Module mapping

For each major directory/package/module:
1. Read its entry point (`__init__.py`, `index.ts`)
2. List its public exports/API surface
3. Identify its single responsibility
4. Map its internal dependencies
5. Map its external dependencies

### 2b. Dependency graph

Trace how modules connect using Grep. Build a mental model of:
- Which modules depend on which
- Where the dependency arrows point (are layers respected?)
- Which modules are "hubs" (many dependents)
- Which modules are "leaves" (no dependents)

### 2c. Pattern extraction

Identify recurring patterns by reading 3-5 representative files from each layer:
- How are services/controllers structured? (base classes, decorators, conventions)
- How is error handling done? (custom error types, try/catch patterns)
- How is validation done? (Zod, Pydantic, Joi, manual)
- How is authentication checked? (middleware, decorators, guards)
- How are tests written? (unit, integration, e2e; mocking approach; fixture patterns)
- How is configuration managed? (env vars, config files, feature flags)
- How are types defined? (interfaces, types, Pydantic models, dataclasses)

### 2d. Anti-pattern detection

Look for:
- God classes/files (>500 lines with mixed responsibilities)
- Circular dependencies
- Inconsistent patterns (same thing done different ways)
- Dead code (unused exports, unreachable paths)
- Missing abstractions (raw infrastructure in business logic)
- Type-unsafe code (`any`, untyped parameters)

### 2e. Convention extraction

Identify the project's conventions:
- **Naming**: camelCase, snake_case, PascalCase, kebab-case for files/classes/functions/variables
- **File organization**: co-located tests? separate test directory?
- **Import ordering**: standard → third-party → internal → relative?
- **Comment style**: JSDoc, docstrings, inline comments?

---

