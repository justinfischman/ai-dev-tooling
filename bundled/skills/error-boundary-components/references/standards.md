<!-- Portable skill; edit this capsule directly. -->

# Error Boundary Components

Components that fetch data from APIs, perform async operations, display user-generated content, or use third-party libraries MUST be wrapped in error boundaries or include error handling.

## Examples

Adapt the rendering boundary and request-error patterns; code examples need project imports and types. Read [error-handling-patterns.md](<../templates/error-handling-patterns.md>).

## Rules

- Required for all data-fetching components
- Required for components using third-party libraries that may throw
- Test error scenarios (mock network failure, test fallback renders)
