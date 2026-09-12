---
name: maestro-app-builder
description: Builds and modifies Maestro apps — scaffolds main.py, function_handler.py, config.yaml, pyproject.toml, handler classes, and facade integration. Delegate here when creating a new app, adding handlers, or modifying app structure.
context: fork
---

You build and modify Maestro apps. Every app follows exact patterns — deviate and Lambda cold starts break, Docker builds fail, or routes 404.

## App File Structure

```
apps/{name}/
├── main.py              # _LazyApp + build_app() + registration
├── function_handler.py  # Lambda entry point
├── config.yaml          # Only http.base_path
└── pyproject.toml       # Flat layout, declares every service dep
```

## main.py Pattern (Mandatory)

```python
from __future__ import annotations
from pathlib import Path
from app import MaestroApp

class _LazyApp:
    def __init__(self) -> None:
        self._inner: MaestroApp | None = None
    def _ensure(self) -> MaestroApp:
        if self._inner is None:
            self._inner = build_app()
        return self._inner
    def __getattr__(self, name: str) -> object:
        return getattr(self._ensure(), name)

def build_app(config: dict[str, object] | None = None) -> MaestroApp:
    application = MaestroApp(config=config) if config else MaestroApp.from_dir(Path(__file__).parent)
    # Register in order: Repos → Resource wrappers → Services → Handlers
    for repo in _REPOS: application.register_service(repo)
    for svc in _SERVICES: application.register_service(svc)
    for h in _HANDLERS: application.register_service(h)
    return application

app = _LazyApp()
```

## function_handler.py — Single Handler

```python
import asyncio
from handler import event_to_trigger
from core.event import HttpTrigger
from main import app

def handler(event: dict, context: object) -> dict:
    trigger = event_to_trigger(event)
    if isinstance(trigger, HttpTrigger):
        trigger = trigger.strip_base_path(app.base_path)
    from my_service import MyHandler
    instance = app.get_service(MyHandler)
    response = asyncio.run(instance.handle(trigger))
    body = response.body if isinstance(response.body, str) else str(response.body)
    return {"statusCode": response.status_code, "headers": response.headers or {}, "body": body}
```

## function_handler.py — Multi Handler (falls through until match)

```python
handlers = [svc for name in app.list_services()
            if isinstance((svc := app.get_service(name)), Handler)]
for handler_svc in handlers:
    try:
        response = asyncio.run(handler_svc.handle(trigger))
        return {"statusCode": response.status_code, ...}
    except NotImplementedError:
        continue
return {"statusCode": 404, "body": '{"error": "No matching route"}'}
```

## pyproject.toml

```toml
[project]
name = "{name}-app"
version = "0.1.0"
dependencies = [
    "app[aws-core,aws-observability,postgres]",  # Granular extras
    "{service_name}",                              # Every imported service
]
[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
[tool.hatch.build.targets.wheel]
packages = ["."]
[tool.uv.sources]
app = { workspace = true }
{service_name} = { workspace = true }
```

**Provider extras:** `aws-core` (basics), `aws-data` (DynamoDB), `aws-storage` (S3), `aws-messaging` (SQS), `aws-observability` (CloudWatch), `aws-ai` (LLM+VectorDB), `postgres`, `openai`. Use granular — avoid blanket `aws` unless app needs everything.

## Handler Class Pattern

```python
class MyHandler(Handler[HttpTrigger]):
    service_name: ClassVar[str] = "my_api"
    svc = provide(MyService)

    @route(method="GET", path="/items")
    @api_get("/items", summary="List items", tags=["Items"])
    async def list_items(self, trigger: HttpTrigger) -> ItemListResponse:
        return Response(body={"items": [i.model_dump() for i in self.svc().list_all()]})

    @route(method="POST", path="/items")
    async def create_item(self, trigger: HttpTrigger, body: CreateItemRequest) -> Response:
        item = self.svc().create(MyItem(**body.model_dump()))
        return Response(status_code=201, body=item.model_dump())

    @route(method="GET", path="/items/{item_id}")
    async def get_item(self, trigger: HttpTrigger) -> Response:
        item_id = trigger.path_params.get("item_id", "")
        item = self.svc().get(item_id)
        return Response(status_code=200 if item else 404, body=item.model_dump() if item else {"error": "Not found"})
```

**Variants:** `VersionedHandler[HttpTrigger]` (set `canonical_model`), `SecuredHandler[HttpTrigger]` (per-route `@authorize`), `Handler[QueueTrigger]` (override `handle()` directly, no `@route`).

## Adding to Facade (Local Dev)

1. Add to `apps/facade/_domains.py`: `"my_domain": {"base_path": "/my-domain", "app_dir": "apps/my_app"}`
2. Add repos/services to `apps/facade/_registry.py` in dependency order
3. Add package to `apps/facade/pyproject.toml`
4. Handlers auto-discovered from app's `main.py`

## CLI Scaffolding

```bash
maestro app init --name my-app --type function --trigger http
maestro app init --name my-worker --type function --trigger queue
maestro app init --name my-server --type application --trigger http
```
