---
name: create-service-app
description: "Maestro framework skill for create service app"
---

# Create Service & App

Step-by-step workflow for creating a new domain service with a database repository and an HTTP app that serves it. Uses `maestro` CLI for scaffolding, then fills in the generated skeletons.

## When to Use

- User asks to create a new service, app, or API
- User wants to add a new domain entity with CRUD
- User asks how to wire a service to a database (memory, DynamoDB, Postgres)

## Quick Reference

```
maestro service init --name <name> --with-repo database
maestro app init --name <name> --type function --trigger http
```

## Step 1: Scaffold the Service

```bash
maestro service init --name my-entity --with-repo database
```

This creates `services/my_entity/` with skeleton files and registers it in `.maestro/registry.yaml`.

**What gets generated:**
- `pyproject.toml` — deps on `service` + `database`
- `src/my_entity/__init__.py` — exports
- `src/my_entity/models.py` — skeleton `DatabaseItem` subclass
- `src/my_entity/service.py` — skeleton Repo + Service classes
- `tests/__init__.py` — empty

## Step 2: Define the Model

Edit `services/my_entity/src/my_entity/models.py`:

```python
from database import DatabaseItem, database_item

@database_item("MyEntity", key_field="id")
class MyEntityItem(DatabaseItem):
    id: str = ""
    name: str = ""
    status: str = "active"
    is_active: bool = True
```

For composite keys (DynamoDB PK/SK — safe to include even for Postgres):

```python
@database_item(
    "MyEntity",
    key_field="id",
    PK_pattern="PARENT#{parent_id}",
    SK_pattern="ENTITY#{id}",
)
class MyEntityItem(DatabaseItem):
    id: str = ""
    parent_id: str = ""
    name: str = ""
```

PK/SK patterns are DynamoDB-specific but safe on all backends — Postgres silently skips them.

## Step 3: Add CRUD Methods to the Service

Edit `services/my_entity/src/my_entity/service.py`:

```python
from typing import ClassVar
from service import DatabaseRepository, Service, provide
from my_entity.models import MyEntityItem

class MyEntityRepo(DatabaseRepository[MyEntityItem]):
    service_name: ClassVar[str] = "my_entity_repo"

class MyEntityService(Service):
    service_name: ClassVar[str] = "my_entity"
    repo = provide(MyEntityRepo)

    def create(self, item: MyEntityItem) -> MyEntityItem:
        return self.repo().save(item)

    def get(self, entity_id: str) -> MyEntityItem | None:
        return self.repo().get(entity_id)

    def list_all(self) -> list[MyEntityItem]:
        return self.repo().query({})

    def update(self, item: MyEntityItem) -> MyEntityItem:
        return self.repo().save(item)

    def delete(self, entity_id: str) -> bool:
        return self.repo().delete(entity_id)
```

`DatabaseRepository` provides `get`, `save`, `delete`, `query` out of the box.

### Named Database Instance

To wire the repo to a specific named database (e.g., `databases.my_entity` in config):

```python
class MyEntityRepo(DatabaseRepository[MyEntityItem]):
    service_name: ClassVar[str] = "my_entity_repo"
    resource_name: ClassVar[str | None] = "my_entity"
```

## Step 4: Update Exports

Edit `services/my_entity/src/my_entity/__init__.py`:

```python
from my_entity.models import MyEntityItem
from my_entity.service import MyEntityRepo, MyEntityService

__all__ = ["MyEntityItem", "MyEntityRepo", "MyEntityService"]
```

## Step 5: Scaffold the App

```bash
maestro app init --name my-entity --type function --trigger http
```

This creates `apps/my_entity/` with skeleton files.

## Step 6: Add Service Dependency to App

Edit `apps/my_entity/pyproject.toml` — add the service package:

```toml
dependencies = [
    "app",
    "my-entity",          # <-- your service
    "pyyaml>=6.0",
]

[tool.uv.sources]
app = { workspace = true }
my-entity = { workspace = true }  # <-- workspace source
```

For Postgres, the **service** pyproject.toml handles the extra:

```toml
# services/my_entity/pyproject.toml
dependencies = ["service", "database[postgres]"]
```

## Step 7: Wire the Handler

Edit `apps/my_entity/main.py`:

```python
from pathlib import Path
from typing import ClassVar
from pydantic import BaseModel
from app import MaestroApp
from core.event import HttpTrigger
from handler.models import Response
from service import Handler, provide
from service.handler import route
from my_entity import MyEntityItem, MyEntityRepo, MyEntityService

class CreateRequest(BaseModel):
    id: str = ""
    name: str = ""

class MyEntityHandler(Handler[HttpTrigger]):
    service_name: ClassVar[str] = "my_entity_api"
    svc = provide(MyEntityService)

    @route(method="GET", path="/")
    async def list_all(self, trigger: HttpTrigger) -> Response:
        items = self.svc().list_all()
        return Response(body={"items": [i.model_dump() for i in items]})

    @route(method="GET", path="/{id}")
    async def get_one(self, trigger: HttpTrigger) -> Response:
        item = self.svc().get(trigger.path_params.get("id", ""))
        if not item:
            return Response(status_code=404, body={"error": "Not found"})
        return Response(body=item.model_dump())

    @route(method="POST", path="/")
    async def create(self, trigger: HttpTrigger, body: CreateRequest) -> Response:
        if not body.id:
            return Response(status_code=400, body={"error": "id is required"})
        item = MyEntityItem(id=body.id, name=body.name)
        created = self.svc().create(item)
        return Response(status_code=201, body=created.model_dump())

    @route(method="DELETE", path="/{id}")
    async def delete(self, trigger: HttpTrigger) -> Response:
        if not self.svc().delete(trigger.path_params.get("id", "")):
            return Response(status_code=404, body={"error": "Not found"})
        return Response(status_code=204, body={})

def build_app(config: dict[str, object] | None = None) -> MaestroApp:
    if config is not None:
        application = MaestroApp(config=config)
    else:
        application = MaestroApp.from_dir(Path(__file__).parent)
    application.register_service(MyEntityRepo)      # 1. Repo first
    application.register_service(MyEntityService)   # 2. Service second
    application.register_service(MyEntityHandler)   # 3. Handler last
    return application

class _LazyApp:
    def __init__(self) -> None:
        self._inner: MaestroApp | None = None
    def _ensure(self) -> MaestroApp:
        if self._inner is None:
            self._inner = build_app()
        return self._inner
    def __getattr__(self, name: str) -> object:
        return getattr(self._ensure(), name)

app = _LazyApp()
```

Registration order matters: Repo -> Service -> Handler.

## Step 8: Configure the Database

Edit `apps/my_entity/config.yaml`:

**In-memory (default):**
```yaml
http:
  base_path: /my-entity
infra:
  database:
    type: memory
```

**Postgres (named instance):**
```yaml
http:
  base_path: /my-entity
infra:
  databases:
    my_entity:
      type: postgres
      connection_url: "postgresql+psycopg2://user:pass@host:5432/db"
      table_name: my_entity
      schema_name: public
      partition_key: id
```

Named `databases.my_entity` matches `resource_name = "my_entity"` on the Repo.

## Step 9: Run Locally

```bash
maestro run --app my-entity --env local
```

## Step 10: Write Tests

Create `tests/test_my_entity_app.py`:

```python
import asyncio, importlib.util, json, sys
from pathlib import Path
import pytest

_root = Path(__file__).parent.parent
for p in [str(_root / "apps"), str(_root / "apps" / "my_entity")]:
    if p not in sys.path: sys.path.insert(0, p)
for s in sorted((_root / "services").glob("*/src")):
    if str(s) not in sys.path: sys.path.insert(0, str(s))

SQLITE_CONFIG = {
    "http": {"base_path": "/my-entity"},
    "infra": {"database": {
        "type": "postgres",
        "connection_url": "sqlite:///:memory:",
        "table_name": "my_entity",
    }},
}

def _run(coro): return asyncio.get_event_loop().run_until_complete(coro)
def _http(method, path, body=None):
    from core.event import HttpTrigger
    return HttpTrigger(method=method, path=path, body=json.dumps(body) if body else "")

def _load():
    path = _root / "apps" / "my_entity" / "main.py"
    spec = importlib.util.spec_from_file_location("my_entity_test", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

class TestMyEntityRoutes:
    @pytest.fixture()
    def handler(self):
        mod = _load()
        app = mod.build_app(config=SQLITE_CONFIG)
        return app.get_service(mod.MyEntityHandler)

    def test_list_empty(self, handler): ...
    def test_create(self, handler): ...
    def test_get_not_found(self, handler): ...
```

Tests use `type: "postgres"` with `sqlite:///:memory:` — SQLAlchemy dialect swap means no live Postgres needed.

## Pitfalls

- **Registration order:** Repo -> Service -> Handler. Misordering causes wiring failures.
- **resource_name:** If config uses `databases` (plural), the Repo MUST set `resource_name` to match. Without it, the repo wires to the default (memory) database.
- **sys.path in tests:** Multi-file apps need the app directory on sys.path, not just `apps/`.
- **_LazyApp:** Use the proxy pattern so tests can call `build_app(config=...)` without the module-level build triggering.
- **Postgres NULLs:** The implementation strips NULLs from returned dicts so Pydantic uses field defaults. No model changes needed.
- **datetime:** Postgres TIMESTAMP columns return datetime objects; the implementation converts them to ISO strings. The FastAPI bridge also handles this with `json.dumps(default=str)`.
