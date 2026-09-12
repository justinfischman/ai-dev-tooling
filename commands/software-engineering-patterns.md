---
name: Software Engineering Patterns
description: Reference for software engineering design patterns and principles — creational, structural, behavioral patterns with Python examples, anti-patterns, and a pattern selection guide.
---

# Software Engineering Patterns

## Foundational Principles

**DRY** — Every piece of knowledge must have a single, authoritative representation. Extract shared logic; don't duplicate.

**KISS** — Prefer the simplest solution that meets requirements. A 10-line function beats a 3-class hierarchy without a concrete reason.

**YAGNI** — Don't build abstractions until required. Extension points are justified only after the second concrete use case.

**Separation of Concerns** — UI logic separate from business logic separate from data access.

**Law of Demeter** — Talk to immediate collaborators only: `user.get_zip_code()` not `user.get_address().get_city().get_zip_code()`.

**DIP (Dependency Inversion)** — High-level modules depend on abstractions. Inject dependencies; don't instantiate infrastructure inside services.

---

## Creational Patterns

**Factory Method** — Create objects without specifying exact class. Use a registry:
```python
class StorageFactory:
    _registry: dict[str, type[Storage]] = {}
    @classmethod
    def register(cls, name: str, impl: type[Storage]) -> None:
        cls._registry[name] = impl
    @classmethod
    def create(cls, name: str, **kwargs: object) -> Storage:
        return cls._registry[name](**kwargs)
```

**Builder** — Separate construction from representation for objects with many optional parameters. Use fluent interface returning `self`.

**Singleton** — One instance. Prefer DI over Singleton; use only for true globals (loggers, metric collectors).

---

## Structural Patterns

**Adapter** — Convert a third-party interface to match your abstraction.

**Facade** — Provide a simplified interface to a complex subsystem. One method instead of orchestrating 4 services.

**Decorator** — Add behavior (logging, caching, retry, auth) without modifying the original class:
```python
class LoggingStorage(Storage):
    def __init__(self, wrapped: Storage, logger: Logger) -> None:
        self._wrapped = wrapped; self._logger = logger
    def save(self, key: str, data: bytes) -> None:
        self._logger.info("Saving", extra={"key": key})
        self._wrapped.save(key, data)
```

**Proxy** — Control access to another object (lazy init, caching, access control).

**Composite** — Treat individual objects and compositions uniformly (file systems, validation chains).

---

## Behavioral Patterns

**Strategy** — Multiple algorithms, select at runtime. Each strategy implements a shared ABC.

**Observer** — One-to-many event notifications without tight coupling. Emit events to registered callbacks.

**Template Method** — Base class defines algorithm skeleton; subclasses override specific steps.

**Command** — Encapsulate a request as an object for queuing, undo/redo, or deferred execution.

**Chain of Responsibility** — Pass requests along a handler chain (middleware, validation chains).

**State** — Object behavior depends on internal state; transitions replace `if/else` chains.

**Repository** — Decouple domain from persistence with a collection-like interface.

---

## Anti-Patterns to Avoid

| Anti-Pattern | Problem | Fix |
|---|---|---|
| **God Object** | One class does everything | Split into focused collaborators |
| **Spaghetti Code** | No clear structure | Apply Separation of Concerns |
| **Lava Flow** | Dead code left "just in case" | Apply YAGNI — delete unused code |
| **Golden Hammer** | One pattern for everything | Choose the right pattern per problem |
| **Premature Optimization** | Optimizing before profiling | Measure first, optimize bottlenecks |
| **Anemic Domain Model** | Domain objects are data-only bags | Put behavior where the data lives |
| **Service Locator** | Global registry hides dependencies | Use explicit constructor injection |
| **Circular Dependencies** | A depends on B depends on A | Extract shared interface, invert dependency |

---

## Pattern Selection Guide

| Problem | Pattern |
|---|---|
| Create objects without specifying exact class | Factory Method / Abstract Factory |
| Complex object with many optional parameters | Builder |
| Need exactly one shared instance | Singleton (prefer DI) |
| Third-party API doesn't match your interface | Adapter |
| Simplify a complex subsystem | Facade |
| Add behavior without modifying existing class | Decorator |
| Multiple algorithms, select at runtime | Strategy |
| React to state changes across components | Observer |
| Process data through sequential steps | Pipeline |
| Decouple domain from persistence | Repository |
| Multiple handlers for a request | Chain of Responsibility |
| Object behavior depends on state | State |
| Encapsulate requests for undo/queue | Command |
| Share algorithm skeleton, vary steps | Template Method |

---

## Clean Architecture Layers

```
Entities (innermost) → Use Cases → Interface Adapters → Frameworks (outermost)
```

**Dependency Rule**: Source code dependencies always point inward. Inner circles know nothing about outer circles.
