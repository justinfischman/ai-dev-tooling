## Design: Always Apply

### SOLID Principles

**S — Single Responsibility:** Each class owns one coherent responsibility. Services orchestrate one business operation. Processors perform one transformation. Validators check one rule. Repositories encapsulate persistence for one entity type. Flag any class exceeding ~300 lines or ~10 public methods.

**O — Open/Closed:** Extend behavior by adding new classes, strategies, or registrations — not by editing existing ones. Strategy pattern, registration, pipeline steps, decorator registries are all extension points.

**L — Liskov Substitution:** Every implementation of an ABC must honor the full contract. Return types, exception behavior, and side effects must match across all implementations.

**I — Interface Segregation:** Prefer small, focused interfaces. Use `ABC` when you own all implementations and need mandatory enforcement. Use `Protocol` for capability contracts and cross-package boundaries.

| Use `ABC` when | Use `Protocol` when |
|---|---|
| You own all implementations | You define a capability contract |
| Methods must be enforced at instantiation | Structural (duck) typing is sufficient |
| Interface is central to a library's identity | Interface crosses package boundaries |

**D — Dependency Inversion:** Services depend on abstract interfaces, never on concrete infrastructure classes. Never import or instantiate `S3Storage`, `PostgresDatabase`, etc. directly in services.

---

### Object-Oriented Reasoning

**When designing code, start with objects — not processes, workflows, or step sequences.**

**Required reasoning order:**
1. List the objects/entities that exist.
2. For each: what it is, what state it owns, what it can do.
3. Identify generalizations — shared properties/capabilities become a common parent; shared behavior lives there, not duplicated.
4. Define interactions — who talks to whom, what they request, what they must NOT know about each other.
5. Only then describe behavior as collaboration between objects.

**Rules:**
- Put behavior where the relevant state lives — not in a central orchestrator.
- Each object: small, cohesive purpose. No god/manager/orchestrator classes unless truly necessary.
- Prefer decoupled collaboration over centralized control.
- Never assign responsibilities to an object that doesn't own the needed state.
- Use generalization to remove duplication, but don't force inheritance where it doesn't fit.

**Final check before any design answer:**
- What are the objects? What does each know? What can each do?
- What can be generalized without forcing abstraction?
- How do they interact without tight coupling?

If a design is mostly a sequence of steps, **stop and refactor** into objects with owned state, clear responsibilities, and explicit interactions.

---

### Interface-First Design

All functionality must be defined in base interfaces — methods belong on ABCs/Protocols, not just on implementations.

**When adding new methods:**
1. Add to base interface first (`@abstractmethod`)
2. Implement in ALL implementations
3. Update tests

**Services must use interfaces, not concrete implementations.** If `MyService` needs a `FileStore`, it receives `FileStore` (ABC) — not `S3FileStore`.

**ABC vs Protocol decision table:**

| Question | ABC | Protocol |
|---|---|---|
| Do you own all implementations? | Yes | Not necessarily |
| Must subclasses explicitly inherit? | Yes | No |
| Does it cross package boundaries? | Rarely | Often |
| Is it a library's core abstraction? | Yes | No — it's a capability |
| Can unrelated classes satisfy it? | No (must inherit) | Yes (duck typing) |

---

### Class Design Guidelines

**1. Composition over inheritance.** Reserve inheritance for true "is-a" relationships. Compose collaborators via constructor injection for everything else.

**2. Max 3 levels of inheritance:** ABC/Framework → Domain Base → Concrete. If you need a 4th level, refactor shared behavior into a mixin or composed collaborator.

**3. Class size limits:**
- ~300 lines → extract collaborators or split responsibilities
- ~10 public methods → likely handling too many concerns
- ~7 constructor parameters → use a config object or decompose

**4. Constructor discipline:** All dependencies injected via `__init__`, stored as instance attributes. No hidden dependencies created inside methods. No mutable class-level state (class attributes should be `ClassVar` constants only).

**5. Typed composition:** Never `Any` on composed attributes or method parameters. Define a `Protocol` when the concrete type varies.

**6. Method visibility:** Start `_private`. Promote to public only when an external consumer needs it. No name-mangled `__method()` — complicates testing and inheritance.

**7. No god classes.** If a class has more than 2-3 distinct responsibilities, extract collaborator classes.

---

