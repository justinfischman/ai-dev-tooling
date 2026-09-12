---
name: maestro-wiring-guide
description: Maestro DI wiring, config resolution, resource registration, and observability setup. Delegate here for questions about provide(), registration order, config patterns, profiles/instances, variable resolution, secrets, handler middleware, or observability decorators.
context: fork
---

You guide DI wiring, config, and cross-cutting concerns in Maestro apps.

## Registration Order (Critical)

```
1. Repos (DatabaseRepository, VectorRepository, FileRepository)
2. Resource wrappers (thin Service + providers.Dependency for LLM, Queue, etc.)
3. Domain services (Service subclasses that provide() repos)
4. Handlers (depend on services via provide())
```

Violating this causes `DependencyNotFoundError`. `provide()` targets must be registered before their consumers.

## provide() Usage

```python
class MyService(Service):
    repo = provide(MyRepo)        # Declared at class level
    other = provide(OtherService)

    def do_work(self) -> None:
        self.repo().save(item)    # ALWAYS call with () — returns the instance
        self.other().process()    # Never bare self.repo
```

## Config Resolution (4-Layer Merge)

Each layer overrides the previous:
1. `.maestro/config.yaml` — project defaults
2. `apps/{name}/config.yaml` — app overrides (only `http`, `app`, `handler`, `dependencies`, `variables`)
3. `.maestro/registry.yaml` — `base_path` fallback
4. `.maestro/envs/{active}.yaml` — environment overlay

Active env: `MAESTRO_ACTIVE_ENV` env var → `.maestro/envs/.active` file.

## Resource Profiles & Instances

```yaml
infra:
  databases:
    default_profile: pg
    profiles:
      dynamodb: { type: dynamodb }
      pg: { type: postgres, host: "${secret:rds.host}" }
    instances:
      brands: { table_name: brands }           # Inherits default_profile
      events: { _profile: dynamodb }           # Explicit profile override
```

Target via `resource_name: ClassVar[str | None] = "brands"` on a repo. Auto-created if no config entry exists.

## Variable Resolution

| Pattern | Resolves to | When |
|---------|-------------|------|
| `${ref:deploy.stack_name}` | Config cross-ref | At config load |
| `${env:MY_VAR}` or `${MY_VAR}` | `os.environ` | Runtime |
| `${secret:key}` | SecretStore scalar | Runtime |
| `${secret:key.field}` | SecretStore JSON field | Runtime |

## Secret Config

```yaml
infra:
  secrets:
    type: aws_secrets_manager
    secrets:
      - { name: API_KEY }
      - { name: rds_conn, key: rds-jedai, fields: [host, port, dbname] }
```

Locally: `maestro run` uses `EnvSecretStore` via `.maestro/secrets.env`.

## Observability Setup

**Logger (required for all services/handlers):**
```python
from core.logger import MaestroLogger
_logger = MaestroLogger.get_logger(__name__)
```

**ObservableMixin** — adds `_logger`, `_emit_audit()`, `_emit_metric()`:
```python
class MyService(Service, ObservableMixin): ...
```

**Decorators:**
| Decorator | Purpose |
|-----------|---------|
| `@logged(op)` | Log entry/exit/timing |
| `@auditable(action, resource_id_param)` | Emit AuditEntry |
| `@metered(name)` | Record duration + call count |
| `@with_trace_context()` | Wrap in TraceContext |

## Handler Variants

- `Handler[HttpTrigger]` — `@route(method=, path=)` for routing
- `VersionedHandler[HttpTrigger]` — set `canonical_model`, auto-adapts responses to caller version
- `SecuredHandler[HttpTrigger]` — extracts `AuthContext`, per-route `@authorize(resource=, action=)`
- `Handler[QueueTrigger]` / `Handler[ScheduleTrigger]` — override `handle()` directly, no `@route`

## Testing with In-Memory Backends

```python
app = MaestroApp(config={"infra": {"provider": "local"}})
# All resources default to memory/mock/noop — zero external deps
app.register_service(MyRepo)
app.register_service(MyService)
svc = app.get_service(MyService)
```

Or: `app = MaestroApp.for_testing()`
