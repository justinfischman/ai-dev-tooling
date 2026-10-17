## Phase 3: Existential Awareness Mapping

This is the most critical capability — knowing what already exists to prevent duplication.

### 3a. Component/utility inventory

Create an exhaustive inventory of:
- **Reusable components** (UI components, base classes, abstract types)
- **Utility functions** (helpers, formatters, validators, converters)
- **Services** (API clients, data services, auth services)
- **Types/interfaces** (shared types, DTOs, domain models)
- **Middleware/interceptors** (auth, logging, error handling, validation)

For each, note: where it lives, what it does, who uses it, whether it's well-tested.

### 3b. "Already exists" index

Build a lookup table:

| Need | Already Exists | Location |
|------|---------------|----------|
| API client | Yes — `ApiClient` class | `src/lib/api/client.ts` |
| Auth hook | Yes — `useAuth` | `src/hooks/use-auth.ts` |
| ... | ... | ... |

---

