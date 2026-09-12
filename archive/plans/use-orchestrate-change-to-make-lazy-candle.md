# Plan: Pipeline Persistence Validation & Dual-Storage Correctness

## Context

The user wants `/orchestrate-change` to coordinate changes that:
1. Ensure statements and all pipeline data are saved correctly when pipelines run
2. Validate that objects that are **both** `@database_item` AND `@file_item` work correctly
   through their repos and stores end-to-end

Exploration revealed one confirmed runtime bug, two service-level capability gaps, and missing
integration test coverage.

---

## Confirmed Bug

### Bug 1: `ReviewResultFile` used but not imported in `StatementService`

**File**: `services/statement/src/statement/service.py` (line 61–77)

`get_paginated_statement_results()` calls `ReviewResultFile.resolve_path(...)` but
`ReviewResultFile` is never imported. Current import is only:
```python
from resource_files import ResourcesFileStoreAccess
```

**Fix**: Add `ReviewResultFile` to the import.

---

## Gaps

### Gap 1: `ReferenceService` has no file store operations

`ReferenceItem` is dual-decorated (`@database_item` + `@file_item`) and implements
`FileBackedMixin`, but `ReferenceService` only has a `DatabaseRepository`. There is no way
to upload or read the backing PDF file through the service. The file fields (`rco_master_id`,
`file_id`, `version_id`, `name`) exist on the model but are never used in a storage operation.

**Service file**: `services/reference/src/reference/service.py`
**Model file**: `services/reference/src/reference/models.py`

### Gap 2: No integration tests validating persistence via real repos

All existing `test_direct_handler.py` tests use mocks. There are no tests that spin up
`MaestroApp.for_testing()` with in-memory DB + file store and verify that after pipeline
handlers run, the data is actually retrievable.

---

## Implementation Plan

### Phase 1 — Bug fix: missing import + test (TDD)

**Pilot file**: `services/statement/src/statement/service.py`

**Step 1a — Write failing test first**

New file: `services/statement/tests/test_paginated_results.py`

```python
class TestGetPaginatedStatementResults:
    def test_returns_presigned_url_when_file_exists(self) -> None:
        # Seeds ReviewResultFile into InMemoryFileStore; calls service; asserts URL returned

    def test_returns_empty_string_when_file_missing(self) -> None:
        # No file seeded; asserts "" returned
```

These tests will fail with `NameError: name 'ReviewResultFile' is not defined`.

**Step 1b — Fix the import**

In `services/statement/src/statement/service.py`, change:
```python
from resource_files import ResourcesFileStoreAccess
```
to:
```python
from resource_files import ResourcesFileStoreAccess, ReviewResultFile
```

**Step 1c — Verify tests pass**

---

### Phase 2 — Dual-storage: add file operations to `ReferenceService` (TDD)

**Design note — repo-per-FileItem rule**: The project convention is that every file item type
that needs storage access should have its own `FileRepository` subclass with an explicit
`resource_name` (not shared with another service's repo, not raw `FileStore` access). Since
`ReferenceItem` is a `@file_item`-decorated `DatabaseItem` (not a `FileItem` subclass), a
direct `FileRepository[ReferenceItem]` isn't type-safe. Instead, define a dedicated
`ReferencePdfRepo(FileRepository[BinaryFileItem])` in `reference/service.py` with
`resource_name = "resources"` — this is the owned repo that identifies the filestore.

**Step 2a — Write failing tests**

New file: `services/reference/tests/test_reference_service_file_ops.py`

Tests to write (these must fail before implementation):
```python
class TestReferenceServiceFileOperations:
    def test_upload_file_stores_pdf_at_computed_path(self) -> None:
        # Spin up app with ReferencePdfRepo, ReferenceRepo, ReferenceService
        # Create ReferenceItem with all file fields; call service.upload_file(item, data)
        # Assert service.file_exists(item) is True

    def test_get_file_returns_uploaded_bytes(self) -> None:
        # After upload_file, call service.get_file(item)
        # Assert returned bytes match what was uploaded

    def test_get_file_returns_none_when_missing(self) -> None:
        # No upload; call service.get_file(item); assert None

    def test_file_exists_false_before_upload(self) -> None:
        # Assert service.file_exists(item) is False before upload

    def test_file_exists_true_after_upload(self) -> None:
        # After upload_file, assert service.file_exists(item) is True

    def test_db_create_and_file_upload_are_independent(self) -> None:
        # service.create(item) → DB record exists; file does not yet
        # service.upload_file(item, data) → file now exists; DB record unchanged
```

**Step 2b — Add `ReferencePdfRepo` + file methods to `ReferenceService`**

In `services/reference/src/reference/service.py`:

```python
from file_store import BinaryFileItem
from service import FileRepository

class ReferencePdfRepo(FileRepository[BinaryFileItem]):
    """File repository for reference PDFs — resources bucket, path from ReferenceItem."""
    service_name: ClassVar[str] = "reference_pdf_repo"
    resource_name: ClassVar[str | None] = "resources"  # reference PDFs live here

    def upload(self, path: str, data: bytes) -> None:
        self.resource().put_file(path, data, content_type="application/pdf")

    def download(self, path: str) -> bytes | None:
        try:
            return self.resource().get_file(path)
        except FileNotFoundError:
            return None

class ReferenceService(Service, ObservableMixin):
    repo = provide(ReferenceRepo)
    extracted_repo = provide(ExtractedReferenceRepo)
    ref_file_repo = provide(ReferencePdfRepo)  # ADD

    def upload_file(self, item: ReferenceItem, data: bytes) -> ReferenceItem:
        path = item.get_file_key()
        if not path:
            raise ValueError("ReferenceItem missing file fields: rco_master_id/file_id/version_id/name required")
        self.ref_file_repo().upload(path, data)
        return item

    def get_file(self, item: ReferenceItem) -> bytes | None:
        path = item.get_file_key()
        if not path:
            return None
        return self.ref_file_repo().download(path)

    def file_exists(self, item: ReferenceItem) -> bool:
        path = item.get_file_key()
        if not path:
            return False
        return self.ref_file_repo().exists(path)  # exists() already on FileRepository
```

**Note**: `resource_name = "resources"` is what "identifies the filestore" per project convention.
The `upload`/`download` wrappers keep raw `FileStore` calls inside the repo layer, not in service methods.

**Step 2c — Verify tests pass**

---

### Phase 3 — Pipeline persistence integration tests

New file: `services/statement_checker/tests/test_pipeline_persistence_integration.py`

Using `MaestroApp.for_testing()` with real in-memory DB + file store (no mocks).

```python
class TestOnPrepPersistenceIntegration:
    def test_on_prep_creates_retrievable_statement(self) -> None:
        # Spin up app with StatementRepo, StatementService, handler
        # Run handler.on_prep(PipelineTaskTrigger(state_name="StatementCheckPrep", ...))
        # Query StatementService.list_for_job(job_id) — must contain the item
        # Assert statement_id, text, job_id are correct

class TestOnPersistReferencesIntegration:
    def test_on_persist_references_creates_retrievable_items(self) -> None:
        # Spin up app with ReferenceRepo, ReferenceService, handler
        # Run handler.on_persist_references(trigger with references list)
        # Query ReferenceService.list_for_job(job_id) — must contain all items
        # Assert superscript, title, job_id match input

    def test_reference_map_in_response_matches_created_items(self) -> None:
        # After on_persist_references, response.body["reference_map"]["1"] must
        # equal the reference_id of the item with superscript="1"

class TestDualStorageRoundTripIntegration:
    def test_reference_db_record_and_file_are_independently_queryable(self) -> None:
        # Spin up app with ReferenceRepo, ReferenceService, ResourcesFileStoreAccess
        # create(item) → DB record present; get_file(item) returns None
        # upload_file(item, data) → file stored at correct path
        # get(reference_id) → DB record still correct
        # get_file(item) → bytes match uploaded data
```

---

## Critical Files

| File | Change |
|---|---|
| `services/statement/src/statement/service.py` | Add `ReviewResultFile` to import |
| `services/reference/src/reference/service.py` | Add `ReferencePdfRepo` class + `ref_file_repo = provide(...)` + 3 file methods |
| `services/statement/tests/test_paginated_results.py` | New — drives Bug 1 fix |
| `services/reference/tests/test_reference_service_file_ops.py` | New — drives Gap 1 fix |
| `services/statement_checker/tests/test_pipeline_persistence_integration.py` | New — Gap 2 |

## Existing Utilities to Reuse

- `MaestroApp.for_testing()` — `src/di-testing/framework/app/src/app/app.py`
- `FileRepository[BinaryFileItem]` base — `src/di-testing/framework/service/src/service/repository/file.py:17`
  - `.exists(path)` already inherited — no need to reimplement
  - `.resource()` gives the underlying `FileStore` for raw `put_file`/`get_file`
- `ReviewResultFile.resolve_path()` — `services/resource_files/src/resource_files/_review_results.py`
- `ReferenceItem.get_file_key()` — `services/reference/src/reference/models.py:53`
- Pattern precedent: `DocumentFileRepo(FileRepository[DocumentFile])` in `services/document/src/document/service.py`
- Pattern precedent: `ResourcesFileStoreAccess(FileRepository[BinaryFileItem])` in `services/resource_files/src/resource_files/service.py:35` — shows raw bytes repo shape
- Existing integration test pattern in `tests/integration/test_asset_services.py`
- Existing handler wiring pattern in `services/statement_checker/tests/test_direct_handler.py`

## Verification

1. **Unit tests**: Run `pytest services/statement/tests/test_paginated_results.py` — must pass
2. **Service tests**: Run `pytest services/reference/tests/test_reference_service_file_ops.py` — must pass
3. **Integration tests**: Run `pytest services/statement_checker/tests/test_pipeline_persistence_integration.py` — must pass
4. **Regression**: Run `pytest services/statement/ services/reference/ services/statement_checker/` — all green
5. **Type check**: Run `mypy --strict` on all modified files — zero errors
