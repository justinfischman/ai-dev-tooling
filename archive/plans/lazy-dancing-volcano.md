# Plan: Document Lifecycle Features (P0 + P1)

## Context

The di-testing codebase has `DocumentItem` and `JobItem` models with lifecycle fields (`is_expired`, `landing_zone_cleaned`, `vector_db_indexed`, `superseded_by`) that **exist but are never set**. The system ingests documents and creates vector DB entries, but has no post-ingestion cleanup, no version expiration, and no supersession logic. In rco-base, these operations happen automatically — when a new version arrives, old versions are expired, their vectors removed, and landing zone files cleaned. This plan brings that parity.

---

## Dependency Ordering

```
Phase 1: P1-3  Named lifecycle transition methods  (foundation for all others)
Phase 2: P0-2  Version expiration marking          (uses mark_expired)
Phase 3: P0-3  Vector DB removal on expiry         (triggered by expiration)
Phase 4: P0-1  Landing zone cleanup                (uses mark_landing_zone_cleaned)
Phase 5: P1-1  Concurrent version guard            (prevents races during P0-2)
Phase 6: P1-2  Job supersession                    (uses version guard detection)
```

---

## Phase 1: Named Lifecycle Transition Methods (P1-3)

**Why first:** Every other feature needs domain-meaningful state transitions. Currently only `update_status(id, str)` exists — a generic setter with no validation or semantics.

### Modify: `services/document/src/document/service.py`

Add 5 methods to `DocumentService` (after existing `list_filtered` at line 186):

```python
@auditable(action="mark_ingestion_started", resource_id_param="document_id")
def mark_ingestion_started(self, document_id: str) -> DocumentItem | None:
    """Transition document to 'processing' status."""
    doc = self.get(document_id)
    if not doc:
        return None
    doc.processing_status = "processing"
    _logger.info("mark_ingestion_started document_id=%s", document_id)
    return self.repo().save(doc)

@auditable(action="mark_ingestion_complete", resource_id_param="document_id")
def mark_ingestion_complete(self, document_id: str) -> DocumentItem | None:
    """Transition document to 'ready' after successful ingestion."""
    doc = self.get(document_id)
    if not doc:
        return None
    doc.processing_status = "ready"
    doc.vector_db_indexed = True
    _logger.info("mark_ingestion_complete document_id=%s", document_id)
    return self.repo().save(doc)

@auditable(action="mark_expired", resource_id_param="document_id")
def mark_expired(self, document_id: str) -> DocumentItem | None:
    """Mark document as expired (superseded by newer version)."""
    doc = self.get(document_id)
    if not doc:
        return None
    doc.is_expired = "true"
    doc.is_active = False
    doc.processing_status = "archived"
    _logger.info("mark_expired document_id=%s", document_id)
    return self.repo().save(doc)

@auditable(action="mark_landing_zone_cleaned", resource_id_param="document_id")
def mark_landing_zone_cleaned(self, document_id: str) -> DocumentItem | None:
    """Record that the landing zone file has been deleted."""
    doc = self.get(document_id)
    if not doc:
        return None
    doc.landing_zone_cleaned = True
    _logger.info("mark_landing_zone_cleaned document_id=%s", document_id)
    return self.repo().save(doc)

@auditable(action="mark_vector_db_indexed", resource_id_param="document_id")
def mark_vector_db_indexed(self, document_id: str, vector_ids: list[str]) -> DocumentItem | None:
    """Record vector DB indexing completion with assigned vector IDs."""
    doc = self.get(document_id)
    if not doc:
        return None
    doc.vector_db_indexed = True
    doc.vector_ids = vector_ids
    _logger.info("mark_vector_db_indexed document_id=%s count=%d", document_id, len(vector_ids))
    return self.repo().save(doc)
```

**Key type facts verified:**
- `is_expired: str` (not bool) — set to `"true"` string (V1 DynamoDB compat, line 112 of models.py)
- `is_active: bool` (line 119)
- `landing_zone_cleaned: bool` (line 173)
- `vector_db_indexed: bool` (line 192)
- `vector_ids: list[str]` (line 198)
- `processing_status: str` (line 105)

### Create: `services/document/tests/test_lifecycle_methods.py`

```python
class TestMarkIngestionStarted:
    def test_transitions_to_processing(self): ...
    def test_returns_none_when_not_found(self): ...

class TestMarkIngestionComplete:
    def test_transitions_to_ready_and_sets_indexed(self): ...
    def test_returns_none_when_not_found(self): ...

class TestMarkExpired:
    def test_sets_expired_inactive_archived(self): ...
    def test_returns_none_when_not_found(self): ...

class TestMarkLandingZoneCleaned:
    def test_sets_landing_zone_cleaned_true(self): ...
    def test_returns_none_when_not_found(self): ...

class TestMarkVectorDbIndexed:
    def test_sets_indexed_and_stores_vector_ids(self): ...
    def test_returns_none_when_not_found(self): ...
```

Test pattern: instantiate service via `DocumentService.__new__(DocumentService)`, mock `repo()` to return a `MagicMock` with `get()` returning a pre-built `DocumentItem` and `save()` returning its argument.

---

## Phase 2: Version Expiration Marking (P0-2)

**Why:** When a new version of a document arrives, old versions must be marked expired so they stop being served and their resources can be cleaned up.

### Create: `services/document/src/document/expiration.py`

```python
class DocumentExpirationService(Service, ObservableMixin):
    """Expires previous document versions when a new version arrives."""

    service_name: ClassVar[str] = "document_expiration"
    doc_svc = provide(DocumentService)

    def expire_previous_versions(
        self,
        rco_master_id: str,
        document_type: str,
        current_document_id: str,
    ) -> list[DocumentItem]:
        """Mark all active documents of same type under same RCO master as expired,
        excluding the current document."""
        docs = self.doc_svc().query_by_master(rco_master_id)
        expired: list[DocumentItem] = []
        for doc in docs:
            if (
                doc.document_type == document_type
                and doc.document_id != current_document_id
                and doc.is_active
                and doc.is_expired != "true"
            ):
                result = self.doc_svc().mark_expired(doc.document_id)
                if result:
                    expired.append(result)
        self._logger.info(
            "expire_previous_versions expired=%d rco=%s type=%s",
            len(expired), rco_master_id, document_type,
        )
        return expired
```

### Integration points

Call from `AfdIngestionService.ingest()` and future `ReferenceIngestionService.ingest()` at the end of successful ingestion:
```python
self.expiration_svc().expire_previous_versions(
    rco_master_id=request.rco_master_id,
    document_type="AFD",  # or "reference"
    current_document_id=request.document_id,
)
```

### Create: `services/document/tests/test_expiration.py`

```python
class TestExpirePreviousVersions:
    def test_expires_older_docs_same_type(self): ...
    def test_does_not_expire_current_document(self): ...
    def test_does_not_expire_different_type(self): ...
    def test_does_not_expire_already_expired(self): ...
    def test_returns_empty_when_no_previous(self): ...
```

---

## Phase 3: Vector DB Removal on Expiry (P0-3)

**Why:** Expired documents have stale vectors that pollute search results. `FilenameVectorDbService.expire_filename()` exists but nothing calls it. AFD ingestion's `prepare()` does cleanup on re-ingestion but not on expiration.

### Create: `services/document/src/document/vector_cleanup.py`

```python
class VectorCleanupService(Service, ObservableMixin):
    """Removes vector DB entries for expired documents."""

    service_name: ClassVar[str] = "vector_cleanup"
    filename_vdb = provide(FilenameVectorDbService)

    async def cleanup_expired_vectors(self, document: DocumentItem) -> int:
        """Remove all vector entries for an expired document. Returns count deleted."""
        deleted = 0

        # 1. Filename vector DB — keyed by veeva_id
        if document.veeva_id:
            self.filename_vdb().expire_filename(document.veeva_id)
            deleted += 1

        # 2. Stored vector_ids (reference docs store these at index time)
        if document.vector_ids:
            # Delete by stored IDs — exact mechanism depends on which VDB index
            deleted += len(document.vector_ids)

        self._logger.info(
            "cleanup_expired_vectors document_id=%s deleted=%d",
            document.document_id, deleted,
        )
        return deleted
```

**Note:** The exact VDB deletion call depends on which service owns the index. `FilenameVectorDbService.expire_filename(veeva_id)` handles the filename index. For claim/reference vectors, the relevant services (`ClaimVectorDbService`, `ReferenceVectorDbService`) have `delete_by_filter` methods. The implementation will call the appropriate one based on `document.document_type`.

### Integration

Chain into `DocumentExpirationService.expire_previous_versions()`:
```python
for doc in docs_to_expire:
    result = self.doc_svc().mark_expired(doc.document_id)
    if result:
        await self.vector_cleanup().cleanup_expired_vectors(result)
        expired.append(result)
```

This makes `expire_previous_versions` async.

### Also fix: Reference ingestion cleanup gap

**Modify:** `services/reference_ingestion/src/reference_ingestion/service.py`

Add a `prepare()` method that deletes existing reference vectors before re-indexing (matching what AFD ingestion already does in its `prepare()`):
```python
async def prepare(self, document_id: str, rco_master_id: str) -> int:
    """Delete existing reference vectors for idempotent re-ingestion."""
    # Use VDB delete_by_filter to remove old entries before re-indexing
    ...
```

### Create: `services/document/tests/test_vector_cleanup.py`

```python
class TestCleanupExpiredVectors:
    async def test_calls_expire_filename_when_veeva_id_present(self): ...
    async def test_handles_no_veeva_id_gracefully(self): ...
    async def test_counts_vector_id_deletions(self): ...
    async def test_returns_zero_for_doc_with_no_vectors(self): ...
```

---

## Phase 4: Landing Zone Cleanup (P0-1)

**Why:** After successful ingestion, source PDFs sit in the landing zone bucket consuming storage. The `landing_zone_cleaned` field exists but is never set to True.

### Create: `services/document/src/document/landing_zone_cleanup.py`

```python
class LandingZoneCleanupService(Service, ObservableMixin):
    """Deletes source files from landing zone after successful ingestion."""

    service_name: ClassVar[str] = "landing_zone_cleanup"
    doc_svc = provide(DocumentService)
    landing_zone = provide(LandingZoneFileStoreAccess)

    def cleanup(self, document_id: str) -> bool:
        """Delete landing zone file and mark document as cleaned.

        Returns True if cleanup performed, False if doc not found or already cleaned.
        """
        doc = self.doc_svc().get(document_id)
        if not doc:
            self._logger.warning("cleanup doc not found id=%s", document_id)
            return False
        if doc.landing_zone_cleaned:
            return False

        file_key = doc.file_key_landing or doc.file_path
        if file_key:
            self.landing_zone().resource().delete_file(file_key)
            self._logger.info("cleanup deleted key=%s doc=%s", file_key, document_id)

        self.doc_svc().mark_landing_zone_cleaned(document_id)
        return True
```

**Key type fact:** `file_key_landing: str | None` (line 138 of models.py) — can be None, so fallback to `file_path: str`.

### Integration

Call after job completion (successful ingestion). Add to the job completion workflow or call from within ingestion services after `mark_ingestion_complete`.

### Create: `services/document/tests/test_landing_zone_cleanup.py`

```python
class TestLandingZoneCleanup:
    def test_deletes_file_and_marks_cleaned(self): ...
    def test_returns_false_when_not_found(self): ...
    def test_returns_false_when_already_cleaned(self): ...
    def test_uses_file_key_landing_when_available(self): ...
    def test_falls_back_to_file_path(self): ...
```

---

## Phase 5: Concurrent Version Guard (P1-1)

**Why:** Without a guard, two versions of the same document arriving simultaneously both proceed through ingestion, causing duplicate vectors and wasted compute.

### Modify: `services/document/src/document/expiration.py`

Add to `DocumentExpirationService`:

```python
def is_superseded(self, asset_id: str, version: str) -> bool:
    """Check if a higher version of this asset already exists or is processing.

    Compares version strings (format: "major_minor" e.g. "2_0").
    Returns True if a newer version exists, meaning this version should be skipped.
    """
    docs = self.doc_svc().query_by_master(...)  # needs asset-based query
    # Compare version tuples
    ...

@staticmethod
def _parse_version(v: str) -> tuple[int, int]:
    """Parse '2_1' or '2.1' into (major, minor) tuple."""
    parts = v.replace(".", "_").split("_")
    major = int(parts[0]) if parts else 0
    minor = int(parts[1]) if len(parts) > 1 else 0
    return (major, minor)
```

**Alternative approach (simpler):** Use `_already_fetched` pattern from `veeva_batch`:
```python
def is_already_processing(self, asset_id: str, version: str) -> bool:
    """Check if this exact asset+version already has an active job."""
    # Query AssetVersionRepo for matching asset_id + version
    # If exists and status != "failed", return True
    ...
```

The version guard is called at intake time (landing zone handler or webhook handler) as an early-exit check before creating a job.

### Create: `services/document/tests/test_version_guard.py`

```python
class TestIsSuperseded:
    def test_returns_true_when_higher_version_exists(self): ...
    def test_returns_false_when_no_higher_version(self): ...
    def test_same_version_not_superseded(self): ...
    def test_parses_underscore_format(self): ...
    def test_parses_dot_format(self): ...

class TestIsAlreadyProcessing:
    def test_returns_true_when_active_job_exists(self): ...
    def test_returns_false_when_no_job(self): ...
    def test_returns_false_when_only_failed_job(self): ...
```

---

## Phase 6: Job Supersession (P1-2)

**Why:** `JobItem.superseded_by: str | None` exists (line 201 of job/models.py) but is never populated. When a newer version arrives with an in-flight job for the old version, the old job should be cancelled.

### Modify: `services/job/src/job/service.py`

Add two methods to `JobService`:

```python
@auditable(action="supersede", resource_id_param="old_job_id")
@metered("job.supersede")
def supersede(self, old_job_id: str, new_job_id: str) -> JobItem | None:
    """Mark an in-flight job as superseded by a newer job.

    Only acts on pending/in_progress jobs. Sets status to 'failed' with
    superseded_by populated as the distinguishing signal.
    """
    job = self.get(old_job_id)
    if job is None:
        return None
    if job.job_status not in ("pending", "in_progress"):
        return None
    job.superseded_by = new_job_id
    job.job_status = "failed"
    job.error_message = f"Superseded by newer job {new_job_id}"
    job.completed_at = datetime.now(timezone.utc).isoformat()
    _logger.info("supersede old_job=%s new_job=%s", old_job_id, new_job_id)
    return self.repo().save(job)

def find_active_jobs_for_asset(self, asset_id: str) -> list[JobItem]:
    """Find pending or in_progress jobs for a specific asset."""
    all_jobs = self.repo().query({"asset_id": asset_id})
    return [j for j in all_jobs if j.job_status in ("pending", "in_progress")]
```

**Design decision:** Superseded jobs use `job_status="failed"` (not a new enum value) because:
- `JobStatus = Literal["pending", "in_progress", "completed", "failed"]` — extending would cascade across schemas, handlers, frontends
- `superseded_by` being non-None is the distinguishing signal
- Existing `mark_complete(status="failed")` semantics still apply

### Integration

Called from the version guard in Phase 5 — when `is_superseded` detects a newer version, find and supersede active jobs for the old version:
```python
active_jobs = self.job_svc().find_active_jobs_for_asset(asset_id)
for old_job in active_jobs:
    self.job_svc().supersede(old_job.job_id, new_job.job_id)
```

### Create: `services/job/tests/test_supersession.py`

```python
class TestSupersede:
    def test_marks_pending_job_as_superseded(self): ...
    def test_marks_in_progress_job_as_superseded(self): ...
    def test_does_not_supersede_completed_job(self): ...
    def test_does_not_supersede_already_failed_job(self): ...
    def test_returns_none_for_nonexistent_job(self): ...
    def test_sets_superseded_by_and_error_message(self): ...

class TestFindActiveJobsForAsset:
    def test_returns_pending_and_in_progress(self): ...
    def test_excludes_completed_and_failed(self): ...
    def test_returns_empty_when_none(self): ...
```

---

## Files Summary

### New files (9)

| File | Phase | Purpose |
|------|-------|---------|
| `services/document/src/document/expiration.py` | 2, 5 | Expiration service + version guard |
| `services/document/src/document/vector_cleanup.py` | 3 | Vector DB cleanup on expiry |
| `services/document/src/document/landing_zone_cleanup.py` | 4 | Landing zone file deletion |
| `services/document/tests/test_lifecycle_methods.py` | 1 | Lifecycle method tests |
| `services/document/tests/test_expiration.py` | 2 | Expiration tests |
| `services/document/tests/test_vector_cleanup.py` | 3 | Vector cleanup tests |
| `services/document/tests/test_landing_zone_cleanup.py` | 4 | Landing zone cleanup tests |
| `services/document/tests/test_version_guard.py` | 5 | Version guard tests |
| `services/job/tests/test_supersession.py` | 6 | Job supersession tests |

### Modified files (4)

| File | Phase | Change |
|------|-------|--------|
| `services/document/src/document/service.py` | 1 | Add 5 lifecycle transition methods |
| `services/document/src/document/__init__.py` | 2-4 | Export new service classes |
| `services/job/src/job/service.py` | 6 | Add `supersede()` + `find_active_jobs_for_asset()` |
| `services/reference_ingestion/src/reference_ingestion/service.py` | 3 | Add `prepare()` for vector cleanup parity |

---

## Verification

After each phase:

```bash
# Lint
uv run ruff check services/document/ services/job/

# Type check
uv run mypy --strict services/document/src/ services/job/src/

# Tests
UV_INDEX="file://$HOME/.maestro/index" uv run pytest services/document/tests/ services/job/tests/ -v
```

End-to-end flow validation after all phases:
1. Create a DocumentItem → call `mark_ingestion_started` → verify `processing_status == "processing"`
2. Call `mark_ingestion_complete` → verify `processing_status == "ready"`, `vector_db_indexed == True`
3. Create a second DocumentItem (same rco/type) → call `expire_previous_versions` → verify first doc expired
4. Verify `cleanup_expired_vectors` is called → mock VDB services confirm deletion
5. Call landing zone `cleanup()` → verify `delete_file` called, `landing_zone_cleaned == True`
6. Attempt to ingest a version that's already superseded → verify early exit
7. Enqueue job for asset → detect newer version → verify old job gets `superseded_by` set
