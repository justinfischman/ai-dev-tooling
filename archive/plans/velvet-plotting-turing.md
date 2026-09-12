# Plan: Align AotInitHandler with Workflow Parameters (Option A — DB Lookup)

## Context

`AotInitHandler.on_init` declares `body: DraftTacticItem`, but the AOTStep0 workflow
parameters only pass a sparse subset of fields that doesn't match the model:

| Workflow passes | DraftTacticItem has | Problem |
|---|---|---|
| `id` | `tactic_id` | silently ignored — `tactic_id` stays `""` |
| `brand_id`, `org_id` | neither field | silently dropped |
| *(nothing)* | `version` | defaults `""` → file_path `"...//tactic.pdf"` → `get_base_path()` returns `""` → `InitStep` reads from empty path → runtime failure |

Fix: the handler accepts a typed `AotInitRequest` matching the workflow shape, loads
the full `DraftTacticItem` from the database via `DraftTacticService.get_latest_version`,
and passes that to `InitStep`. Workflow parameters are updated to align with the new model.

---

## Files Changed

| File | Change |
|---|---|
| `services/aot_pipeline/src/aot_pipeline/handlers.py` | Add `AotInitRequest` model; update handler body type, add `DraftTacticService` dep |
| `services/asset/src/asset/service.py` | No change needed — `get_latest_version` already exists |
| `workflows/aot_intake.py` | Fix AOTStep0 parameters: rename `id` → `tactic_id`, remove `brand_id`/`org_id` |
| `apps/aot_init/main.py` | Register `DraftTacticService` |
| `services/aot_pipeline/tests/test_aot_init_handler.py` | New — TDD tests (write first) |
| `workflows/tests/test_aot_pipelines.py` | Add parameter-correctness tests |

---

## Phase 1 — Failing Tests (TDD gate)

### New file: `services/aot_pipeline/tests/test_aot_init_handler.py`

Three tests using `AsyncMock` for `DraftTacticService` and `InitStep`:

1. `test_on_init_loads_tactic_by_tactic_id`
   — verify `svc.get_latest_version("t1")` is called with the tactic_id from the request

2. `test_on_init_passes_loaded_tactic_to_step`
   — verify `step.execute(loaded_tactic)` is called with the `DraftTacticItem` returned
     by the service, NOT the sparse `AotInitRequest`

3. `test_on_init_raises_when_tactic_not_found`
   — service returns `None` → handler raises `MaestroError`

All three must **fail** before implementation, **pass** after.

### Updates to `workflows/tests/test_aot_pipelines.py`

Add to `TestAotIntakePipeline`:

4. `test_step0_parameters_use_tactic_id_key`
   — `"tactic_id.$" in node.parameters`

5. `test_step0_parameters_do_not_contain_id_key`
   — `"id.$" not in node.parameters`

6. `test_step0_parameters_exclude_brand_id_and_org_id`
   — `"brand_id.$" not in node.parameters and "org_id.$" not in node.parameters`

---

## Phase 2 — Implementation

### 1. `services/aot_pipeline/src/aot_pipeline/handlers.py`

Add `AotInitRequest` as a small Pydantic model at the top of the file (before the handler classes):

```python
from pydantic import Field
from core.model import Model   # or BaseModel — match existing pattern

class AotInitRequest(Model):
    tactic_id: str = Field(default="")
    job_id: str = Field(default="")
    rco_master_id: str = Field(default="")
    tactic_type: str = Field(default="")
    audience: str = Field(default="")
```

Update `AotInitHandler`:
- Add import: `from asset import DraftTacticService`
- Remove import: `DraftTacticItem` (no longer used in this file)
- Add `tactic_svc = provide(DraftTacticService)`
- Change `body: DraftTacticItem` → `body: AotInitRequest`
- Replace body of `on_init`:
  ```python
  job_id = body.job_id
  rco_master_id = body.rco_master_id
  if job_id or rco_master_id:
      ctx: dict[str, object] = {}
      if job_id:
          ctx["job_id"] = job_id
      if rco_master_id:
          ctx["rco_master_id"] = rco_master_id
      TraceContext.set(**ctx)
  tactic = self.tactic_svc().get_latest_version(body.tactic_id)
  if tactic is None:
      from core.exceptions import MaestroError
      raise MaestroError(f"DraftTacticItem not found: tactic_id={body.tactic_id!r}")
  self.step().set_run_context(job_id=job_id, rco_master_id=rco_master_id)
  pages = await self.step().execute(tactic)
  output = InitOutput(pages=pages)
  return Response(body=output.model_dump(mode="json"))
  ```

### 2. `workflows/aot_intake.py`

Replace AOTStep0 `parameters` block:
```python
parameters={
    "job_id.$":        "$.job_id",
    "tactic_id.$":     "$.aot_request.id",           # renamed: id → tactic_id
    "rco_master_id.$": "$.aot_request.rco_master_id",
    "tactic_type.$":   "$.aot_request.tactic_type",
    "audience.$":      "$.aot_request.audience",
    # brand_id, org_id removed — not fields on AotInitRequest
},
```

### 3. `apps/aot_init/main.py`

Add registration:
```python
from asset import DraftTacticRepo, DraftTacticService  # add DraftTacticService
...
application.register_service(DraftTacticRepo)
application.register_service(DraftTacticService)       # add this line
```

---

## Phase 3 — Verify

```bash
# Run tests for aot_pipeline handlers (new + existing)
uv run pytest services/aot_pipeline/tests/test_aot_init_handler.py -v

# Run workflow parameter tests
uv run pytest workflows/tests/test_aot_pipelines.py -v

# Full aot_pipeline suite — no regressions
uv run pytest services/aot_pipeline/tests/ -v

# Type check changed files
uv run mypy --strict services/aot_pipeline/src/aot_pipeline/handlers.py
uv run mypy --strict workflows/aot_intake.py
uv run mypy --strict apps/aot_init/main.py
```

---

## Out of Scope (noted, not fixed here)

- `version` is not yet in `aot_request` at job creation time — handler uses `get_latest_version`
  as the correct fallback. Adding explicit version selection is a follow-on once the job creation
  path includes `version` in its payload.
- `DraftTacticService` needs `DraftTacticRepo` already registered — it is (present in `main.py`).
  The service's `provide(DraftTacticRepo)` resolves automatically.
