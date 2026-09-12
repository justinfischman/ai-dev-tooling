---
name: business-doc-to-app
description: Extract features, entities, APIs, and integrations from a business document (PRD, spec, requirements) and map them into Maestro services, apps, and infrastructure. Use when the user provides a business document, feature spec, or requirements list and wants it translated into implementation.
---

# Business Document to App

Transforms a business document into a concrete Maestro implementation plan and scaffolded code. Reads the document, extracts domain concepts, checks for existing services to reuse, maps concepts to framework primitives, and produces working services and apps.

## When to Use

- User provides a PRD, feature spec, requirements doc, or business brief
- User asks to "build this" or "implement this spec"
- User pastes requirements and wants them mapped to services/apps
- User wants to add features from a document to an existing app

## Workflow Overview

```
Document → Extract → Classify → Check Reuse → Map → Plan → Scaffold → Implement → Test
```

## Phase 1: Extract Domain Concepts

Read the business document and extract these categories:

### Extraction Checklist

| Category | What to look for | Example |
|----------|-----------------|---------|
| **Entities** | Nouns with attributes, things stored/retrieved | "Order", "Product", "User Profile" |
| **Operations** | Verbs acting on entities (CRUD + domain-specific) | "create order", "calculate total", "approve claim" |
| **APIs** | Endpoints, webhooks, HTTP interactions | "POST /orders", "webhook on payment" |
| **Integrations** | External services, third-party APIs | "Stripe payments", "SendGrid email" |
| **Events** | Async triggers, notifications, background jobs | "on order placed", "nightly report" |
| **Business rules** | Constraints, validations, state machines | "order must have >= 1 item", "status transitions" |
| **Auth requirements** | Roles, permissions, access control | "admin can approve", "user sees own orders" |
| **Search / AI** | Semantic search, LLM, embeddings | "find similar claims", "generate summary" |

### Output Format

Produce a structured summary:

```markdown
## Extracted Concepts

### Entities
- **Order** — id, customer_id, items, total, status (draft→submitted→approved→completed)
- **OrderItem** — id, order_id, product_id, quantity, price

### Operations
- CRUD for Order, OrderItem
- calculate_total(order_id) — sum items, apply discounts
- approve_order(order_id) — transitions status, validates business rules

### APIs
- GET/POST/PUT/DELETE /orders
- POST /orders/{id}/approve
- GET /orders/{id}/items

### Integrations
- Stripe: charge on order approval
- SendGrid: confirmation email on completion

### Events
- on_order_approved → trigger payment
- on_payment_success → send confirmation email

### Business Rules
- Order must have >= 1 item to submit
- Only admin role can approve orders > $10,000
```

## Phase 2: Check for Reuse

**Before creating anything, search for existing services.** This is mandatory per workspace rules.

### Search Commands

```bash
# Search existing services
ls services/*/src/*/service.py

# Search for entity/model names
rg "class.*Item\b" services/*/src/*/models.py

# Search for service class names
rg "class.*Service\b" services/*/src/*/service.py

# Check existing apps
ls apps/*/main.py

# Check registry
cat .maestro/registry.yaml
```

### Reuse Decision Matrix

| Finding | Action |
|---------|--------|
| Exact service exists (e.g., `OrderService`) | `provide(OrderService)` — no new service |
| Partial overlap (service does 3/5 needed ops) | Extend existing service with new methods |
| Same infra, different domain | New service, reuse infra config profiles |
| Nothing exists | Create new service via `maestro service init` |

## Phase 3: Map Concepts to Framework Primitives

Use this mapping table to translate each extracted concept into the correct Maestro primitive.

| Business concept | Framework primitive | When to use |
|-----------------|---------------------|-------------|
| Persisted entity with CRUD | `DatabaseItem` + `DatabaseRepository[T]` + `Service` | Any entity stored in DB |
| File/document storage | `FileRepository[T]` or thin `Service` + `Dependency(instance_of=FileStore)` | Blobs, uploads, documents |
| Semantic search over docs | `VectorDocumentModel` + `VectorRepository[T]` + async `Service` | Similarity search, RAG |
| HTTP API surface | `Handler[HttpTrigger]` + `@route(method, path)` | REST endpoints |
| Queue consumer | `Handler[QueueTrigger]` + `handle()` override | Async message processing |
| Scheduled job | `Handler[ScheduleTrigger]` + `handle()` override | Cron/periodic tasks |
| External SaaS API | `Client` subclass + `Integration[Client]` | Stripe, SendGrid, Twilio |
| LLM / AI capability | Thin `Service` + `providers.Dependency(instance_of=LLM)` | Chat, summarize, classify |
| Embeddings | Thin `Service` + `providers.Dependency(instance_of=Embeddings)` | Vector encoding |
| Business rules / validation | Methods on the domain `Service` (not separate classes) | Constraints, state transitions |
| Cross-service dependency | `provide(OtherService)` on the consuming service | Service-to-service calls |
| Auth / permissions | `Authenticator` + `Authorizer` infra (config-driven) | Role checks, token validation |

### Grouping Into Services and Apps

**One service per bounded context.** Group related entities and operations:

```
OrderService
├── OrderRepo (DatabaseRepository[OrderItem])
├── OrderItemRepo (DatabaseRepository[OrderItemItem])
├── create_order() → uses both repos
├── calculate_total() → reads OrderItemRepo
└── approve_order() → validates rules, updates status
```

**One app per deployment boundary.** Group related handlers:

```
order-api (app)
├── OrderHandler (Handler[HttpTrigger]) — CRUD routes
├── OrderApprovalHandler (Handler[HttpTrigger]) — approval routes
└── wires: OrderRepo → OrderService → Handlers
```

**Separate apps for different trigger types:**

```
order-api         — HTTP (function --trigger http)
order-worker      — Queue (function --trigger queue)
order-scheduler   — Schedule (function --trigger schedule)
```

## Phase 4: Build the Implementation Plan

Structure the plan as ordered phases. Each phase is independently testable.

### Plan Template

```markdown
## Implementation Plan

### Phase 1: Service — {service_name}
- [ ] `maestro service init --name {name} --with-repo {database|file|vector}`
- [ ] Define models in `models.py`
- [ ] Implement service methods in `service.py`
- [ ] Update `__init__.py` exports
- [ ] Write unit tests
- [ ] Build, test, commit

### Phase 2: Service — {next_service} (if needed)
(repeat)

### Phase 3: App — {app_name}
- [ ] `maestro app init --name {name} --type {function|application} [--trigger {http|queue|...}]`
- [ ] Add service deps to `pyproject.toml` + `[tool.uv.sources]`
- [ ] Wire handler in `main.py` (registration order: Repo → Service → Handler)
- [ ] Configure `config.yaml` (http.base_path, infra instances)
- [ ] Write integration tests
- [ ] Build, test, commit

### Phase 4: App — {next_app} (if different trigger type)
(repeat)

### Phase 5: Documentation & Validation
- [ ] Update AGENTS.md for new packages
- [ ] Run full test suite
- [ ] `maestro run --app {name}` — verify locally
```

## Phase 5: Scaffold and Implement

Follow the `create-service-app` skill for detailed scaffolding steps. Key reminders:

### CLI Scaffolding

```bash
maestro service init --name orders --with-repo database
maestro app init --name orders --type function --trigger http
```

### Registration Order (Critical)

```python
def build_app(config: dict[str, object] | None = None) -> MaestroApp:
    application = MaestroApp.from_dir(Path(__file__).parent) if config is None else MaestroApp(config=config)
    application.register_service(OrderRepo)         # 1. Repos first
    application.register_service(OrderItemRepo)     # 2. More repos
    application.register_service(OrderService)      # 3. Services next
    application.register_service(OrderHandler)      # 4. Handlers last
    return application
```

### Config Wiring

```yaml
# apps/orders/config.yaml
http:
  base_path: /orders
infra:
  databases:
    instances:
      orders:
        table_name: orders
      order_items:
        table_name: order_items
```

Named instances match `resource_name` on each Repository.

### Test Pattern

Use `build_app(config=SQLITE_CONFIG)` for isolation:

```python
SQLITE_CONFIG: dict[str, object] = {
    "http": {"base_path": "/orders"},
    "infra": {"database": {
        "type": "postgres",
        "connection_url": "sqlite:///:memory:",
        "table_name": "orders",
    }},
}
```

## Phase 6: Integration Wiring

For external integrations (Stripe, SendGrid, etc.):

```python
from service import Integration

class StripeClient:
    def __init__(self, api_key: str) -> None:
        self._api_key = api_key

    async def charge(self, amount: int, currency: str) -> dict[str, object]:
        ...

class StripeIntegration(Integration[StripeClient]):
    service_name: ClassVar[str] = "stripe"
```

For LLM / AI features:

```python
from dependency_injector import providers
from core import LLM
from service import Service

class SummaryService(Service):
    service_name: ClassVar[str] = "summary"
    llm = providers.Dependency(instance_of=LLM)

    async def summarize(self, text: str) -> str:
        response = await self.llm().chat([...])
        return response.content
```

## Pitfalls

- **Reuse before create.** Always search `services/` first. Duplicate services cause DI wiring conflicts.
- **Registration order.** Repo → Service → Handler. Misordering breaks `provide()` resolution.
- **`resource_name` must match config.** If config uses `databases.instances.orders`, the Repo must set `resource_name = "orders"`.
- **One `service_name` per class.** Two services with the same `service_name` collide in the DI container.
- **Explicit app deps.** Every imported service must be in `pyproject.toml` dependencies AND `[tool.uv.sources]`.
- **TDD applies.** Write failing tests before implementing service methods.
- **`_LazyApp` pattern.** Module-level `app = _LazyApp()` prevents build on import; tests call `build_app(config=...)` directly.
- **Multi-handler apps.** `function_handler.py` must iterate all handlers with `NotImplementedError` fall-through.

## Quick Decision Reference

**"Should this be a new service or added to an existing one?"**
- Same bounded context (e.g., Order + OrderItem) → same service
- Different domain (e.g., Order vs Notification) → different service

**"Function app or application app?"**
- Has HTTP routes or event triggers → `function` (Lambda-compatible)
- Long-running process, WebSocket, background worker → `application`

**"One app or multiple?"**
- Different trigger types (HTTP + Queue) → separate apps
- Same trigger type, same domain → one app, multiple handlers

**"Database, file, or vector repo?"**
- Structured entity with queries → `DatabaseRepository`
- Blob/document storage → `FileRepository`
- Similarity search → `VectorRepository`
