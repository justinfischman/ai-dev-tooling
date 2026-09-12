# Plan: Wire Additional Doc Types into AotInitHandler

## Context

`AotInitHandler.on_init()` currently accepts only `DraftTacticItem` (via `AotInitRequest`).
The `InitStep` was refactored to accept any `AotParseable`, enabling other document types
(`AfdTacticItem`, `ReferenceItem`, `GoldenDataFile`) to enter the AOT intake pipeline.
This plan completes that wiring: typed request schemas per doc type, a Pydantic discriminated
union for handler dispatch, and the `AotParseable` method gaps filled on each domain model.

---

## `AotParseable` Protocol Gap Analysis

`AotParseable` requires: `get_file_path()`, `get_base_path()`, `get_rco_master_id()`, `page_count: int`

| Model | `get_file_path` | `get_base_path` | `get_rco_master_id` | `page_count` |
|---|---|---|---|---|
| `DraftTacticItem` | ✓ | ✓ | ✓ | ✓ |
| `AfdTacticItem` | ✓ | **missing** | ✓ | ✓ field |
| `ReferenceItem` | **missing** | ✓ | ✓ | ✓ field |
| `GoldenDataFile` | **missing** | ✓ | **missing** | **missing** |

---

## Design

### 1. Fill Protocol Gaps in Domain Models

**`AfdTacticItem`** (`services/document/src/document/models.py`):
```python
def get_base_path(self) -> str:
    return f"{self.rco_master_id}/afds/{self.afd_id}/{self.version}"
```

**`ReferenceItem`** (`services/reference/src/reference/models.py`):
```python
def get_file_path(self) -> str:
    return self.file_path
```
(`file_path` is the `@file_item`-computed attribute, same as `get_file_key()` returns)

**`GoldenDataFile`** (`services/resource_files/src/resource_files/_source_documents.py`):
```python
page_count: int = Field(default=0, description="Number of pages in the PDF")

def get_file_path(self) -> str:
    return self.file_path

def get_rco_master_id(self) -> str:
    return self.rco_master_id
```

### 2. Discriminated Union Request Schemas in `handlers.py`

Add a shared base and four concrete variants:

```python
class AotInitRequestBase(BaseModel):
    """Shared execution context for all AOT init request variants."""
    job_id: str = Field(default="")
    rco_master_id: str = Field(default="")
    document_type: str = Field(default="")  # narrowed to Literal in subclasses

    def to_document(self) -> AotParseable:
        raise NotImplementedError

class AotDraftTacticRequest(AotInitRequestBase):  # replaces AotInitRequest
    document_type: Literal["draft_tactic"] = "draft_tactic"
    tactic_id: str = Field(default="")
    version: str = Field(default="")
    tactic_type: str = Field(default="")
    audience: str = Field(default="")

    def to_document(self) -> DraftTacticItem: ...

class AotAfdTacticRequest(AotInitRequestBase):
    document_type: Literal["afd_tactic"] = "afd_tactic"
    afd_id: str = Field(default="")
    version: str = Field(default="")
    tactic_type: str = Field(default="")
    audience: str = Field(default="")
    name: str = Field(default="")

    def to_document(self) -> AfdTacticItem: ...

class AotReferenceRequest(AotInitRequestBase):
    document_type: Literal["reference"] = "reference"
    reference_id: str = Field(default="")
    file_id: str = Field(default="")
    version_id: str = Field(default="")
    name: str = Field(default="")

    def to_document(self) -> ReferenceItem: ...

class AotGoldenDataRequest(AotInitRequestBase):
    document_type: Literal["golden_data"] = "golden_data"
    document_id: str = Field(default="")
    golden_file_type: str = Field(default="")
    audience_type: str = Field(default="")
    lq_non_lq: str = Field(default="")
    name: str = Field(default="")

    def to_document(self) -> GoldenDataFile: ...

AotInitBody = Annotated[
    AotDraftTacticRequest | AotAfdTacticRequest | AotReferenceRequest | AotGoldenDataRequest,
    Field(discriminator="document_type"),
]
```

### 3. Update `AotInitHandler.on_init()`

```python
@route(state_name="AOTStep0")
async def on_init(self, trigger: DirectTrigger, body: AotInitBody) -> Response:
    req = cast(AotInitRequestBase, body)   # safe: all variants inherit base
    job_id = req.job_id
    rco_master_id = req.rco_master_id
    if job_id or rco_master_id:
        ctx: dict[str, object] = {}
        if job_id:
            ctx["job_id"] = job_id
        if rco_master_id:
            ctx["rco_master_id"] = rco_master_id
        TraceContext.set(**ctx)
    self.step().set_run_context(job_id=job_id, rco_master_id=rco_master_id)
    doc = req.to_document()
    pages = await self.step().execute(doc)
    output = InitOutput(pages=pages)
    return Response(body=output.model_dump(mode="json"))
```

### 4. Update `aot_intake.py` Workflow

Add `document_type` to `AOTStep0` parameters so the handler can discriminate:
```python
parameters={
    "document_type.$": "$.aot_request.document_type",
    "job_id.$": "$.job_id",
    "rco_master_id.$": "$.aot_request.rco_master_id",
    ...existing fields...
},
```

---

## Files

| Action | Path | Change |
|---|---|---|
| **Edit** | `services/document/src/document/models.py` | Add `get_base_path()` to `AfdTacticItem` |
| **Edit** | `services/reference/src/reference/models.py` | Add `get_file_path()` to `ReferenceItem` |
| **Edit** | `services/resource_files/src/resource_files/_source_documents.py` | Add `page_count`, `get_file_path()`, `get_rco_master_id()` to `GoldenDataFile` |
| **Edit** | `services/aot_pipeline/src/aot_pipeline/handlers.py` | Add base + 4 variants, `AotInitBody`, update handler |
| **Edit** | `workflows/aot_intake.py` | Add `document_type.$` param to `AOTStep0` |
| **Edit** | `services/aot_pipeline/tests/test_handlers.py` | Rename existing class, add 3 new schema tests + `TestAotInitBody` |
| **Edit** | `services/document/tests/test_models.py` | Add `AotParseable` conformance test for `AfdTacticItem` |
| **Edit** | `services/reference/tests/test_models.py` | Add `AotParseable` conformance test for `ReferenceItem` |
| **Edit** | `services/resource_files/tests/test_source_documents.py` | Add `AotParseable` conformance test for `GoldenDataFile` |

---

## Imports to Add in `handlers.py`

```python
from typing import Annotated, cast, Literal
from aot_pipeline.steps import InitStep, ...
from asset import DraftTacticItem
from document.models import AfdTacticItem
from reference.models import ReferenceItem
from resource_files import GoldenDataFile
from rco_document.protocols import AotParseable
```

---

## Not in Scope

- Adding `document_type` as an instance field on domain models (`AfdTacticItem`, etc.) — only the request schemas carry it as a discriminator
- Migrating other pipelines to multi-type dispatch
- `afd_tactic_ingestion` or `reference_ingestion` workflow changes

---

## Verification

```bash
# Domain model protocol conformance
cd services/document && uv run pytest tests/ -v -k "parseable"
cd services/reference && uv run pytest tests/ -v -k "parseable"
cd services/resource_files && uv run pytest tests/ -v -k "parseable"

# Handler dispatch
cd services/aot_pipeline && uv run pytest tests/ -v
```
