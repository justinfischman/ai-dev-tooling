---
name: TypeScript Naming Conventions
description: Reference for TypeScript naming standards — camelCase, PascalCase, UPPER_SNAKE_CASE for variables, components, interfaces, constants, enums, and private members.
---

# TypeScript Naming Conventions

| Element | Convention | Example |
|---|---|---|
| Variables and functions | `camelCase` | `const userName`, `function getUser()` |
| React Components | `PascalCase` | `const UserProfile: React.FC = ...` |
| Interfaces and Types | `PascalCase` | `interface UserData`, `type ValidationStatus` |
| Constants | `UPPER_SNAKE_CASE` | `const MAX_FILE_SIZE = 10 * 1024 * 1024` |
| Enum members | `PascalCase` | `enum UserRole { Admin = "admin" }` |
| Private class members | `#` prefix or `private` keyword | `#userId`, `private userId` |

## Examples

**Good:**
```typescript
const userName = "john";
function calculateScore(): number { return 0; }

const UserProfile: React.FC = () => <div />;

interface UserData { name: string; }
type ValidationStatus = "pending" | "completed";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

enum UserRole {
  Admin = "admin",
  User = "user"
}
```

**Bad:**
```typescript
const UserName = "john";         // PascalCase for variable — wrong
function calculate_score() {}    // snake_case for function — wrong
const userProfile = () => <div />; // camelCase for component — wrong
const max_file_size = 1024;      // lowercase for constant — wrong
```

## Rules

- `any` is forbidden — use `unknown` and narrow, or define a proper type
- Export interfaces/types from the file where they are defined
- Prefer `interface` for object shapes, `type` for unions/intersections
- Use discriminated unions for state machines and variant types

## Enforcement

```json
// .eslintrc.json
{
  "@typescript-eslint/naming-convention": [
    "error",
    { "selector": "variable", "format": ["camelCase", "UPPER_CASE"] },
    { "selector": "typeLike", "format": ["PascalCase"] }
  ]
}
```
