# Plan: Polymorphic Type Safety, Capability Protocols & Event-Driven IaC

## Context

The codebase is a 26-package Python framework (core → infra → framework) for building cloud-native applications. It already has zero `Any` usage, 30+ runtime-checkable Protocols, a rich decorator ecosystem, and typed generic pipelines. The goal is to push type safety further — fixing the remaining `object` hotspots, strengthening generic bounds, extracting new capability Protocols/Mixins from observed-but-implicit patterns, unifying duplicated service-layer logic, adding `@triggers`/`@triggered` decorators that auto-generate IaC, enhancing pipelines with parallel/branch support, and adding versioning sugar.

---

## Phase A — Type Annotation Hotspot Fixes
*Targeted, safe, no behavioral change*

### A1. `composable.py` — `list[type[object]]` → `list[type[Resource]]`
- **File**: `core/src/core/capabilities/composable.py:14,20`
- **Change**: Import `Resource` from `core.resource._base` and replace `list[type[object]]` in `Composable.resource_dependencies` and `@composable()` parameter.
- **Why**: Resource dependencies can only ever be `Resource` subclasses; `object` loses all type safety.

### A2. `_observable.py` — Typed infra duck-typing slots
- **File**: `core/src/core/observability/_observable.py:34,36,50,51,52`
- **Change**: Define three narrow Protocols in `core/src/core/observability/_infra_protocols.py`:
  ```python
  @runtime_checkable
  class _AuditorProto(Protocol):
      def record(self, entry: AuditEntry) -> None: ...

  @runtime_checkable
  class _TelemetryProto(Protocol):
      def record(self, metric: MetricRecord) -> None: ...

  @runtime_checkable
  class _EmitterProto(Protocol):
      def emit(self, event: Event[BaseModel]) -> None: ...
  ```
  Replace `_auditor: object | None`, `_telemetry: object | None`, `_emitter: object | None` with these Protocol types. Replace `_emit_audit(entry: object)` → `_emit_audit(entry: AuditEntry)` and `_emit_metric(record: object)` → `_emit_metric(record: MetricRecord)`.
- **Why**: `ObservableMixin` duck-types infra to avoid circular imports; narrow Protocols enforce the duck-type contract statically without introducing circular imports.

### A3. `events.py` — Type `handle_trigger()` return
- **File**: `core/src/core/capabilities/events.py:27`
- **Change**: Add to `core/src/core/_types.py`:
  ```python
  TriggerResult = Response | dict[str, object] | None
  ```
  Replace `handle_trigger(self, trigger: TriggerEvent) -> object` with `-> TriggerResult`.
- **Why**: The `object` return erases the response type at every call site.

### A4. `AdapterChain` — Replace `# type: ignore` with `cast()`
- **File**: `core/src/core/versioning/adapter.py:61,67`
- **Change**: `from typing import cast`; replace `# type: ignore[return-value]` on `forward`/`backward` with `return cast(TTo, result)` / `return cast(TFrom, result)`.
- **Why**: Semantically identical but communicates intent; `cast` is searchable, `type: ignore` is silent.

### A5. `Middleware` Protocol
- **File**: `framework/service/src/service/handler/_middleware.py` (new) + `base.py:97`
- **Change**:
  ```python
  @runtime_checkable
  class Middleware(Protocol):
      async def process(
          self, trigger: TriggerEvent, next: Callable[[TriggerEvent], Awaitable[TriggerResult]]
      ) -> TriggerResult: ...
  ```
  Replace `middleware: ClassVar[list[object]]` in `Handler` → `ClassVar[list[Middleware]]`.
- **Why**: Middleware is clearly a capability contract, not an opaque `object`.

### A6. `ResponseFormatter.format()` return type
- **File**: `infra/handler/src/handler/base.py`
- **Change**: Replace `-> object` with `-> dict[str, object] | str | bytes | None`.
- **Why**: The three branches of cloud response formatting have known types.

### A7. Unify `find_selectable_base()` — duplicated MRO walk
- **Files**: `core/src/core/resource/_selectable.py:148-166` and `core/src/core/client/_selectable.py:72-79`
- **Change**: Extract `find_abstract_base(cls: type[T], bound: type[T]) -> type[T]` into `core/src/core/_mro.py`. Both modules import from it.
- **Why**: Same MRO-walking algorithm duplicated in two places; one bugfix would need to be applied twice.

---

## Phase B — Service Layer Protocol/Mixin Extraction
*Eliminate duplicated logic across Handler, Repository, Integration*

Deep exploration found three files (`handler/base.py`, `repository/base.py`, `integration.py`) each independently implement:
- `_to_snake_case()` utility
- `__init_subclass__` generic type extraction (walk `__orig_bases__`, call `get_args()`)
- `service_name` auto-generation from class name

### B1. Extract `_to_snake_case()` to shared utility
- **Files**: `handler/base.py:351`, `repository/base.py:93`, `integration.py:102`
- **Fix**: `framework/service/src/service/_utils.py` with `to_snake_case(name: str) -> str`. Remove all three duplicates.

### B2. `GenericTypedMixin` — shared `__init_subclass__` generic extraction
- **Files**: `handler/base.py:313-332`, `repository/base.py:70-90`, `integration.py:89-99`
- **Fix**: `GenericTypedMixin` with a `_extract_generic_type(bound: type[T], index: int = 0) -> type[T] | None` classmethod. Each subclass calls it in `__init_subclass__` instead of re-implementing the walk.
- **File**: `framework/service/src/service/_generics.py` (new)

### B3. `ServiceNamed` Protocol + `ServiceNamedMixin`
- **Pattern**: All three auto-generate `service_name` from snake_case class name when empty.
- **Fix**: Protocol `ServiceNamed` with `service_name: ClassVar[str]` + `ServiceNamedMixin` that implements the auto-generation in `__init_subclass__`. `Service`, `Handler`, `Repository`, `Integration` all inherit `ServiceNamedMixin`.
- **File**: `framework/service/src/service/_naming.py` (new)

### B4. `SerializableRepository[TItem, TStorage]` Protocol
- **Pattern**: `DatabaseRepository._serialize()` / `_deserialize()` and `FileRepository` equivalents are extension hooks with identical intent.
- **Fix**:
  ```python
  class SerializableRepository(Protocol[TItem, TStorage]):
      def _serialize(self, item: TItem) -> TStorage: ...
      def _deserialize(self, data: TStorage) -> TItem: ...
  ```
- **File**: `framework/service/src/service/repository/_serializable.py` (new)

### B5. `LoggedRepositoryMixin` — auto-apply `@logged` to CRUD methods
- **Pattern**: `DatabaseRepository` and `FileRepository` both manually decorate every public CRUD method with `@logged(...)`. Same list of operations in both.
- **Fix**: A mixin that in `__init_subclass__` wraps all methods matching a `_CRUD_METHODS` frozenset with `@logged`. Subclasses declare the method; logging is automatic.
- **File**: `framework/service/src/service/repository/_logged.py` (new)

### B6. `ResourceBacked[TResource]` Protocol
- **Pattern**: Handler (FunctionRuntime), Repository (Database/FileStore/VectorDB), Integration (Client) all carry a callable provider returning a typed instance.
- **Fix**:
  ```python
  class ResourceBacked(Protocol[TResource]):
      def _get_resource(self) -> TResource: ...
  ```
  Standardize `self.resource()`, `self.client()`, `self.runtime` access to `_get_resource()`.

### B7. `FlaggableMixin` — feature flag capability
- **Pattern**: `@feature_flag(name, default)` decorator duck-types `self._flags: FeatureFlags` — this is implicit.
- **Fix**: Define `Flaggable` Protocol + `FlaggableMixin` with `_flags: FeatureFlags` as a typed attribute. The decorator requires `Flaggable`, enforced at definition time.
- **File**: `framework/feature-flags/src/feature_flags/_mixin.py` (new)

---

## Phase C — New Core Capability Protocols / Mixins
*Capabilities that emerge from existing patterns but aren't yet formalized*

### C1. `Readable` Protocol + `ReadableMixin`
- **File**: `core/src/core/capabilities/readable.py` (new)
- **Purpose**: Any domain object that can produce structured text for a `DocReader` or LLM prompt.
  ```python
  @runtime_checkable
  class Readable(Protocol):
      def to_readable_text(self) -> str: ...
      def to_readable_sections(self) -> list[ReadableSection]: ...

  class ReadableSection(BaseModel):
      heading: str
      content: str
      level: int = 1
  ```
- **Decorator**: `@readable(heading_field?, content_fields?)` — auto-implements `to_readable_text()` from Pydantic model fields.
- **Why**: `DocReader` currently accepts `bytes`; `Readable` lets domain objects self-describe for typed doc-reader pipelines.

### C2. `Schedulable` Protocol + `@schedulable` decorator
- **File**: `core/src/core/capabilities/schedulable.py` (new)
- **Purpose**: Services/resources invoked on a schedule.
  ```python
  @runtime_checkable
  class Schedulable(Protocol):
      schedule_expression: ClassVar[str]  # "rate(5 minutes)"
      schedule_timezone: ClassVar[str]
  ```
- **Decorator**: `@schedulable(expression, timezone="UTC")` — stamps ClassVars; IaC generator auto-creates EventBridge Scheduler rules.
- **Why**: Schedule config currently lives in YAML; `@schedulable` is code-first and generates EventBridge resources at deploy time.

### C3. `Streamable` Protocol
- **File**: `core/src/core/capabilities/streamable.py` (new)
- **Purpose**: Services that support streaming (SSE, chunked HTTP).
  ```python
  @runtime_checkable
  class Streamable(Protocol):
      async def stream(self, trigger: HttpTrigger) -> AsyncIterator[bytes]: ...
  ```
- **Why**: Currently streaming is ad-hoc; a Protocol lets the OpenAPI generator and handler base recognize it and configure streaming correctly.

### C4. `Paginatable[TItem]` Protocol + `@paginatable` decorator
- **File**: `core/src/core/capabilities/paginatable.py` (new)
- **Purpose**: Repositories/services with cursor or offset pagination. `PaginatedResponse[T]` already exists in `core/schema.py`; this formalizes producing it.
  ```python
  @runtime_checkable
  class Paginatable(Protocol[TItem]):
      async def paginate(self, cursor: str | None, limit: int) -> PaginatedResponse[TItem]: ...
  ```
- **Decorator**: `@paginatable(default_limit=20, max_limit=100)` — validates limit, injects cursor, wraps return in `PaginatedResponse`.

### C5. `EventRouterMixin` — typed event dispatch from observed emitter pattern
- **File**: `core/src/core/capabilities/event_router.py` (new)
- **Pattern from**: `Emitter.emit()` type-checks against a union of event types and dispatches to specialized methods — same pattern as `TriggerableMixin` but for domain events.
- **Fix**: A mixin that routes incoming `Event[BaseModel]` instances to `_on_{event_type}` methods. Unifies the duplicate dispatch logic in `Emitter`, `Auditor`, and any future event consumer.
  ```python
  class EventRouterMixin:
      def route_event(self, event: Event[BaseModel]) -> None:
          handler_name = f"_on_{event.event_type}"
          if (handler := getattr(self, handler_name, None)):
              handler(event)
  ```

### C6. `CloudRuntimeResource` Protocol
- **File**: `core/src/core/capabilities/cloud_runtime.py` (new)
- **Pattern from**: `FunctionRuntime(HealthCheckableMixin, TriggerableMixin)` — the mixin composition for cloud-invocable resources is a clear capability contract.
- **Fix**:
  ```python
  @runtime_checkable
  class CloudRuntimeResource(Protocol):
      def __call__(self, event: dict[str, object], context: object) -> dict[str, object]: ...
  ```
  Implement as `CloudRuntimeMixin` with default error-wrapping behavior on `__call__`.

### C7. `AuthHeaderMixin` — extract HTTP auth header building from `Client`
- **File**: `core/src/core/client/_auth.py` (new)
- **Pattern from**: `Client._build_headers()` and `Client._build_auth_header()` in `client/_base.py:150-171` manually build bearer/api_key/basic auth headers.
- **Fix**: `AuthHeaderMixin` with `_build_auth_header(config: AuthConfig) -> dict[str, str]`. `Client` inherits this mixin. Any other HTTP-capable class (e.g., a webhook emitter) can also reuse it.

### C8. `MetadataResolver` Protocol — precedence-based field resolution
- **File**: `framework/openapi/src/openapi/_resolver.py` (new)
- **Pattern from**: `openapi/_collector.py:213-271` implements a multi-source precedence resolution for endpoint metadata — explicit > api_meta > inferred default. The logic repeats for `_build_http_entry` and `_build_trigger_entry`.
- **Fix**: `MetadataResolver` Protocol with `resolve(sources: list[dict[str, object]]) -> dict[str, object]` implementing first-wins precedence. Used by both builder functions to eliminate the duplication.

---

## Phase D — Generic Infra ABCs
*Strengthen generic bounds on `Queue`, `Cache`, and optionally `Database`*

### D1. `Queue[TMessage: BaseModel]` — Generic message queue
- **File**: `infra/message-queue/src/message_queue/base.py`
- **Change**:
  ```python
  TMessage = TypeVar("TMessage", bound=BaseModel)

  class Queue(SelectableResource, Generic[TMessage]):
      @abstractmethod
      async def send(self, message: TMessage) -> None: ...
      @abstractmethod
      async def receive(self, max_messages: int = 1) -> list[TMessage]: ...
  ```
- **Why**: Currently `send(message: dict[str, object])` — no compile-time guarantee that the right message type reaches the right queue.

### D2. `Cache[TValue: BaseModel]` — Generic cache
- **File**: `infra/cache/src/cache/base.py`
- **Change**:
  ```python
  TValue = TypeVar("TValue", bound=BaseModel)

  class Cache(SelectableResource, Generic[TValue]):
      @abstractmethod
      async def get(self, key: str) -> TValue | None: ...
      @abstractmethod
      async def set(self, key: str, value: TValue, ttl: int | None = None) -> None: ...
  ```
- **Why**: Currently `get()` returns `dict[str, object]`; callers parse manually. Generic cache returns typed values directly.

### D3. `Database[TItem: DatabaseItem]` — Optional generic database
- **File**: `infra/database/src/database/base.py`
- **Note**: Larger scope (affects all concrete implementations and `DatabaseRepository`). Pilot on one repository first. May be deferred to a follow-up plan if scope is too large.

---

## Phase E — `@triggers` / `@triggered` Event Decorator API with IaC Integration
*New semantic event wiring that auto-generates CloudFormation at deploy time*

### E1. Core problem: trigger ≠ event, and HTTP already handles body parsing

Domain events (`Event[TData]`) and trigger types (`TriggerEvent`) are intentionally separate. An HTTP request from API Gateway arrives as an `HttpTrigger` — not as `Event[OrderCreated]`. An SQS message body may contain a serialized event, but the envelope is a `QueueTrigger`. The existing handler body-parsing already uses function signature type hints to deserialize HTTP bodies into Pydantic models.

The `@triggered(by=EventType)` decorator must account for this — it provides **semantic metadata for IaC** and, optionally, a **trigger-to-event extraction strategy** for non-HTTP triggers.

### E2. `TriggerEventExtractor[TTrigger, TEventData]` Protocol
- **File**: `core/src/core/event/_extraction.py` (new)
- **Purpose**: Per-trigger-type strategy for extracting domain event data from the trigger payload.
  ```python
  class TriggerEventExtractor(Protocol[TTrigger, TEventData]):
      def can_extract(self, trigger: TTrigger) -> bool: ...
      def extract(self, trigger: TTrigger) -> TEventData: ...
  ```
- **Built-in extractors** (registered by default):
  | Trigger Type | Extraction Strategy |
  |---|---|
  | `QueueTrigger` | `json.loads(trigger.message_body)` → validate as `TEventData` via Pydantic |
  | `NotificationTrigger` | Parse SNS/EventBridge `detail` or `message` field → validate as `TEventData` |
  | `HttpTrigger` | **No-op** — body parsing is already driven by function signature type hints; `@triggered` adds IaC metadata only |
  | `PipelineTaskTrigger` | `trigger.input` dict → validate as `TEventData` |
- **Why**: The extraction logic must be separated from the domain event type itself — `OrderCreated` shouldn't know it lives in `trigger.message_body` for SQS vs. `trigger.detail` for EventBridge.

### E3. New decorators in `core/src/core/event/_wiring.py` (new file)

```python
def triggers(
    event_type: type[Event[BaseModel]],
    *,
    bus_name: str | None = None,
) -> Callable[[type[T]], type[T]]:
    """
    Marks a class as producing this event type.
    Stamps TRIGGERS_ATTR; delegates to @produces_event() for capability tracking.
    Adds IaC metadata for EventBridge PutEvents IAM policy generation.
    """

def triggered(
    *,
    by: type[Event[BaseModel]],
    source: str | None = None,
    extractor: type[TriggerEventExtractor[TriggerEvent, BaseModel]] | None = None,
) -> Callable[[type[T]], type[T]]:
    """
    Marks a class as being invoked when the given domain event fires.
    - For HTTP handlers: stamps IaC metadata only; body parsing unchanged (driven by signature).
    - For Queue/Notification handlers: registers `extractor` (or uses default for trigger type)
      to deserialize the trigger payload into the event data before dispatch.
    Stamps TRIGGERED_BY_ATTR; delegates to @accepts_trigger() for capability tracking.
    Adds IaC metadata for EventBridge Rule + Lambda Permission generation.
    """
```

### E4. Runtime deserialization flow (non-HTTP)
```
Raw Lambda Event (SQS batch / EventBridge envelope)
  ↓ EventToTriggerAdapter (existing)
QueueTrigger | NotificationTrigger (existing)
  ↓ TriggerEventExtractor.extract(trigger) → BaseModel  (NEW)
OrderCreated data (Pydantic model)
  ↓ Handler method receives typed event data
```
For HTTP: the existing flow is unchanged — body parsing reads the function signature's type annotation.

### E5. IaC manifest integration
- **File**: `deploy/src/deploy/_manifest.py` — Add `EventWiringEntry(producer_service, consumer_service, event_type, bus_name)`.
- **File**: `deploy/src/deploy/_manifest_builder.py` — Scan registered services for `TRIGGERS_ATTR` and `TRIGGERED_BY_ATTR`; auto-populate `manifest.event_sources`.
- **File**: `deploy/src/deploy/_iac_generator.py` — When `EventWiringEntry` is present, emit:
  - `AWS::Events::Rule` targeting the consumer Lambda
  - `AWS::Lambda::Permission` granting EventBridge invocation
  - IAM `PutEvents` policy on the producer

### E6. Usage example
```python
# Queue-driven handler: message body deserialized as OrderCreated
@triggered(by=OrderCreated, source="order-service")   # extractor=QueueExtractor auto-selected
@triggers(OrderProcessed)
class OrderProcessingHandler(Handler[QueueTrigger]):
    async def handle(self, trigger: QueueTrigger, event: OrderCreated) -> Response:
        ...

# HTTP handler: body parsed from signature type hint, @triggered adds IaC metadata only
@triggered(by=OrderCreated)
class OrderWebhookHandler(Handler[HttpTrigger]):
    async def create_order(self, trigger: HttpTrigger, body: OrderCreated) -> Response:
        ...
```

### E7. Relationship to existing decorators
- `@triggers` calls `@produces_event` internally — unified, not duplicated.
- `@triggered(by=Event)` is new; `@accepts_trigger(TriggerType)` remains for raw HTTP/Queue trigger type routing.
- All existing code is backward compatible.

---

## Phase F — Pipeline Enhancements
*Add parallel execution and conditional branching while preserving type safety*

### F1. `ParallelStep` — Typed async fan-out
- **File**: `framework/pipeline/src/pipeline/_step.py`
- **Change**: `ParallelStep(PipelineStep[TInput, tuple[T1, T2]])` that runs N steps concurrently with `asyncio.gather()` and returns a typed tuple. `Pipeline.parallel(*steps) -> Pipeline[TFirst, tuple[...]]`.
- **Why**: Currently parallel execution requires dropping to the state machine. Simple async fan-out should be expressible in the data pipeline.

### F2. `BranchStep` — Conditional branching
- **File**: `framework/pipeline/src/pipeline/_step.py`
- **Change**:
  ```python
  class BranchStep(PipelineStep[TInput, TOutput]):
      def __init__(
          self,
          condition: Callable[[TInput], bool],
          then_step: PipelineStep[TInput, TOutput],
          else_step: PipelineStep[TInput, TOutput],
      ) -> None: ...
  ```
  `.branch(condition, then_step, else_step)` on `Pipeline`.
- **Why**: Conditional routing currently requires duplicating pipeline setup or escaping to state machine.

### F3. `MergeStep` — Typed fan-in
- **File**: `framework/pipeline/src/pipeline/_step.py`
- **Change**: `MergeStep(PipelineStep[tuple[T1, T2], TOutput])` takes a `ParallelStep` result and merges it via a provided `merge: Callable[[T1, T2], TOutput]`.
- **Why**: Completes the parallel fan-out/fan-in pattern.

---

## Phase G — Versioning Sugar
*Make versioning easy for any developer-defined object*

### G1. `@versioned` convenience decorator
- **File**: `core/src/core/versioning/sugar.py` (new)
- **Purpose**: Single decorator for the 90% case — a model with a version and optional auto-migration.
  ```python
  @versioned(name="OrderModel", version="v2", previous=OrderModelV1, renames={"customer_id": "buyer_id"})
  class OrderModelV2(BaseModel): ...
  ```
  Internally delegates to `@versioned_model(...)` and registers the auto-adapter.
- **Why**: `@versioned_model` has 5+ parameters; `@versioned` captures the common case in one line.

### G2. `@versioned_service` — Class-level version range
- **File**: `core/src/core/versioning/sugar.py` (new)
- **Purpose**: Apply a version range to all `@route` methods in a `Handler` class at once.
  ```python
  @versioned_service(from_version="v2", until_version="v3")
  class PaymentHandlerV2(Handler[HttpTrigger]): ...
  ```
- **Why**: Currently version ranges must be applied to each `@route` method individually.

### G3. `current_api_version()` top-level helper
- **File**: `core/src/core/versioning/context.py`
- **Change**: Export `current_api_version() -> str` — currently buried in `version_context_var`.
- **Why**: Handlers frequently read the current version; the existing accessor name `current_version_context()` is verbose.

---

## Critical Files

| File | Phase | Role |
|---|---|---|
| `core/src/core/capabilities/composable.py` | A1 | `object` → `Resource` |
| `core/src/core/observability/_observable.py` | A2 | `object` → Protocol types |
| `core/src/core/observability/_infra_protocols.py` | A2 | New narrow infra Protocols (new) |
| `core/src/core/capabilities/events.py` | A3 | `TriggerResult` return type |
| `core/src/core/_types.py` | A3 | `TriggerResult` alias |
| `core/src/core/versioning/adapter.py` | A4 | `cast()` replacement |
| `framework/service/src/service/handler/_middleware.py` | A5 | `Middleware` Protocol (new) |
| `framework/service/src/service/handler/base.py` | A5 | `list[object]` → `list[Middleware]` |
| `infra/handler/src/handler/base.py` | A6 | `ResponseFormatter` return type |
| `core/src/core/_mro.py` | A7 | Shared MRO walk utility (new) |
| `framework/service/src/service/_utils.py` | B1 | `to_snake_case` utility (new) |
| `framework/service/src/service/_generics.py` | B2 | `GenericTypedMixin` (new) |
| `framework/service/src/service/_naming.py` | B3 | `ServiceNamed` Protocol + Mixin (new) |
| `framework/service/src/service/repository/_serializable.py` | B4 | `SerializableRepository` Protocol (new) |
| `framework/service/src/service/repository/_logged.py` | B5 | `LoggedRepositoryMixin` (new) |
| `framework/feature-flags/src/feature_flags/_mixin.py` | B7 | `FlaggableMixin` (new) |
| `core/src/core/capabilities/readable.py` | C1 | `Readable` Protocol (new) |
| `core/src/core/capabilities/schedulable.py` | C2 | `Schedulable` Protocol (new) |
| `core/src/core/capabilities/streamable.py` | C3 | `Streamable` Protocol (new) |
| `core/src/core/capabilities/paginatable.py` | C4 | `Paginatable` Protocol (new) |
| `core/src/core/capabilities/event_router.py` | C5 | `EventRouterMixin` (new) |
| `core/src/core/capabilities/cloud_runtime.py` | C6 | `CloudRuntimeResource` Protocol (new) |
| `core/src/core/client/_auth.py` | C7 | `AuthHeaderMixin` (new) |
| `framework/openapi/src/openapi/_resolver.py` | C8 | `MetadataResolver` Protocol (new) |
| `infra/message-queue/src/message_queue/base.py` | D1 | `Queue[TMessage]` generic |
| `infra/cache/src/cache/base.py` | D2 | `Cache[TValue]` generic |
| `core/src/core/event/_extraction.py` | E2 | `TriggerEventExtractor` Protocol + built-in extractors (new) |
| `core/src/core/event/_wiring.py` | E3 | `@triggers` / `@triggered` decorators (new) |
| `deploy/src/deploy/_manifest.py` | E5 | `EventWiringEntry` dataclass |
| `deploy/src/deploy/_iac_generator.py` | E5 | EventBridge IaC generation |
| `framework/pipeline/src/pipeline/_step.py` | F1-F3 | Parallel + branch steps |
| `core/src/core/versioning/sugar.py` | G1-G2 | `@versioned`, `@versioned_service` (new) |

---

## Pilot Strategy

Per CLAUDE.md, every non-trivial multi-package change must be piloted:

1. **Phase A** — No pilot needed (targeted 1-line fixes). Apply all A items together.
2. **Phase B** — Pilot `to_snake_case` extraction (B1) first; confirm tests pass. Then pilot `GenericTypedMixin` (B2) in `Integration` before applying to `Handler` and `Repository`.
3. **Phase C** — Pilot `Readable` (C1) on one domain model; confirm doc-reader can consume it before adding remaining Protocols.
4. **Phase D** — Pilot `Queue[TMessage]` (D1) on one queue + one handler. Verify all implementations pass before applying to `Cache`.
5. **Phase E** — Pilot `@triggers`/`@triggered` (E1) on one service pair; manually inspect the generated CloudFormation. Wire into manifest builder (E2) and verify full deploy output.
6. **Phase F** — Pilot `ParallelStep` (F1) with a 2-step pipeline test before adding `BranchStep` and `MergeStep`.
7. **Phase G** — Pilot `@versioned` (G1) on one existing versioned model; verify `AdapterRegistry` still resolves correctly.

---

## Verification

For each phase:
1. `mypy --strict` on changed files — zero new errors
2. `pytest src/di-testing/core/tests/` and `pytest src/di-testing/framework/*/tests/` — all pass
3. **Phase D**: `maestro deploy --dry-run` on a test app — diff CloudFormation output to confirm EventBridge rules and Lambda permissions appear
4. **Phase E**: integration tests against local DynamoDB / in-memory queue implementations
5. **Phase F**: multi-step pipeline test validating types flow correctly through parallel and branch steps
