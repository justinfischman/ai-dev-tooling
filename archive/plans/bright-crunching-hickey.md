# Phase 5: V2 Data Model Cleanup + get_review Dynamic Assembly

## Context

Phases 1-4 (V1 entity models, adapters, handler validation) are **complete and committed**. This plan covers two related pieces:

1. **Data model cleanup** — Align the V2 statement_result models with the correct two-table design
2. **get_review assembler** — Dynamically assemble V1 response payloads from clean V2 items

---

## Current State vs Target

### User's Vision: Two Distinct Tables

1. **statements** — The actual statement: bounding box, content, page, taxonomy type, etc.
2. **statement-check-results** — Per (statement, check_type): the result of running one check on one statement

### What Already Exists

**`services/statement/` — Statement service (CORRECT)**
- `StatementItem` (V2 canonical): `statement_id`, `text`, `statement_type`, `page_number`, `bounding_box`, `BoundingBoxOrder`, `SecondaryBoundingBox`, `Superscript`, `Footnotes`, `line_bbox`, `job_id`, `reference_ids`
- DB key: `PK=JOB#{job_id}`, `SK=STMT#{statement_id}`
- Also has indexes: `STMT_PG#{page_number}#{statement_id}`, `STMT_TYPE#{statement_type}#{statement_id}`
- Has V1 adapter from `StatementItemV1Item`

**`services/statement_result/` — Statement check results (NEEDS CLEANUP)**
- 7 models (`CflResultItem`, `LabelExactResultItem`, etc.) — each stored separately per check type
- DB key: `PK=JOB#{job_id}`, `SK=STMT_RESULT#<TYPE>#{statement_result_id}`
- **Problem:** Each model embeds ALL statement metadata fields (Statement, TaxonomyType, Page, BoundingBox, etc.) as duplicated V1 legacy fields
- The check-specific data fields (`cfl_validation_data`, `crs_result_data`, etc.) are also duplicated across ALL models via `StatementItemV1Base` inheritance — only one is populated per item

### V1 Envelope (StatementResultV1Item) — Job-Level Metadata

This stores per-job summary/metadata: `FileName`, `PageCount`, `LastReviewed`, `CategorySummary`, `LabelSubstantiationStatus`, `References`, `StandardSafetyElements`, `Statements`, `Visual_Elements`, `TCGItems`

**Where these fields live in V2:**
| V1 Field | V2 Source |
|---|---|
| `FileName` | `AssetItem.file_name` (asset service) |
| `PageCount` | `DraftTacticItem.page_count` (asset service) |
| `LastReviewed` | `AssetItem.LastReviewed` or `JobItem.updated_at` |
| `CategorySummary` | **ORPHANED** — must be derived from statement `TaxonomyType` counts |
| `LabelSubstantiationStatus` | **ORPHANED** — must be derived from label check results |
| `References` | `ReferenceItem` (reference service, PK=JOB#{job_id}) |
| `StandardSafetyElements` | `StandardSafetyTacticResultItem` (tactic_result service) |
| `Statements` | `StatementItem` (statement service, PK=JOB#{job_id}) + check results merged |
| `Visual_Elements` | **ORPHANED** — similarity visual element subset |
| `TCGItems` | `TcgSimilarityTacticResultItem` (tactic_result service) |

---

## Decision: Where to Place Orphaned V1 Fields

Three fields have no V2 home: `CategorySummary`, `LabelSubstantiationStatus`, `Visual_Elements`.

**Options for review:**

| Option | Where | Pros | Cons |
|--------|-------|------|------|
| A. Derive at request time | `ReviewAssemblerService` | No storage needed, always fresh | Slightly more compute per request |
| B. Store on `JobItem` | `services/job/src/job/models.py` | Single source of truth per job | Needs recomputation on statement changes |
| C. New `JobSummaryItem` | Separate item in JOB# partition | Clean separation from job lifecycle | Another model to maintain |

**Recommendation: Option A (derive at request time)** — These are all computable from existing data:
- `CategorySummary` = count `StatementItem.statement_type` values across all statements for the job
- `LabelSubstantiationStatus` = derive from label check pass/fail ratio
- `Visual_Elements` = filter similarity results by visual element type

This eliminates the need for a new model and keeps the data model clean. The assembler caches the result via `ReviewCache` so derivation only happens once per job.

---

## Phase 5A: Statement Result Model Cleanup

**Goal:** Remove duplicated statement metadata from `*ResultItem` models. Each check result should reference statements by `statement_id` only.

### Current `*ResultItem` Fields (all 7 models share these via inheritance)

**Should KEEP (check-result-specific):**
- `statement_result_id`, `job_id`, `statement_id`, `check_id`
- `status`, `score`, `passed`, `details`, `raw_response`
- Per-model extras: `tnm_subtype` (TnmResultItem), `mci_rule_name` (MciResultItem)

**Should REMOVE (duplicated statement data — already lives on `StatementItem`):**
- `Statement`, `TaxonomyType`, `Page`, `BoundingBox`, `SecondaryBoundingBox`
- `BoundingBoxOrder`, `Superscript`, `Footnotes`, `line_bbox`
- `statement_check_result_id`

**Should REMOVE (other check results — only one is populated per item):**
- `cfl_validation_data`, `label_result_data`, `crs_result_data`
- `similar_statements_data`, `MCIValidationResult`, `TruthfulNotMisleadingResult`

### Proposed Clean `*ResultItem` Shape

```python
class StatementCheckResultBase(DatabaseItem):
    """Base for all per-check result items."""
    statement_result_id: str = Field(default="", description="Unique result ID")
    job_id: str = Field(default="", description="Parent job")
    statement_id: str = Field(default="", description="FK to StatementItem")
    check_id: str = Field(default="", description="Check definition ID")
    status: str = Field(default="pending", description="Review status")
    score: float | None = Field(default=None, description="Confidence score")
    passed: bool | None = Field(default=None, description="Pass/fail")
    details: dict[str, object] = Field(default_factory=dict, description="Check-specific result data")
    raw_response: str = Field(default="", description="Raw LLM response")

class CflResultItem(StatementCheckResultBase):
    """CFL check result — details contains the CFL validation payload."""

class TnmResultItem(StatementCheckResultBase):
    """TNM check result."""
    tnm_subtype: str = Field(default="", description="TNM sub-check type")

class MciResultItem(StatementCheckResultBase):
    """MCI check result."""
    mci_rule_name: str = Field(default="", description="MCI rule evaluated")
```

### V1 Backward Adapter Changes

The adapters currently do `id` ↔ `statement_result_id` rename. After cleanup, `backward()` must also:
1. Read the associated `StatementItem` (by `statement_id`)
2. Reconstruct the V1 combined-row shape by merging statement data + check result `details`
3. Populate the aliased check-specific field (`1B_CFLValidation`, etc.) from `details`

This is where the **assembler** lives — it does this reconstruction at response time.

### Files to Modify

| File | Change |
|------|--------|
| `services/statement_result/src/statement_result/models.py` | Remove duplicated fields from all 7 models, extract `StatementCheckResultBase` |
| `services/statement_result/src/statement_result/models_v1.py` | Keep as-is (V1 shapes preserved for adapter reference) |
| `services/statement_result/src/statement_result/service.py` | Update if query patterns change |
| `services/statement_result/tests/` | Update tests for new model shapes |

---

## Phase 5B: get_review Dynamic Response Assembly

**Goal:** Assemble V1-shaped `get_review` responses from clean V2 models at request time.

### Algorithm

```
1. Load all StatementItems for job (PK=JOB#{job_id}, SK begins_with STMT#)
2. Load all check results for job (PK=JOB#{job_id}, SK begins_with STMT_RESULT#)
3. For each statement:
   a. Start with statement data (text, page, bounding_box, taxonomy_type, etc.)
   b. Find all check results where statement_id matches
   c. For each check result, extract `details` and map to V1 aliased key:
      - CFL → "1B_CFLValidation"
      - LabelExact → "1B_LabelResult"
      - CRS → "1C_Result"
      - Similarity → "1D_SimilarStatements"
      - TNM → "TruthfulNotMisleadingResult"
      - MCI → "MCIValidationResult"
   d. Produce combined dict matching StatementItemV1Base shape
4. Filter statements by page
5. Derive envelope fields (CategorySummary, References, etc.)
6. Return complete V1 response shape
```

### Service Class

```python
class ReviewAssemblerService(Service, ObservableMixin):
    """Assembles V1 get_review response from V2 statements + check results."""

    statement_svc = provide(StatementService)
    stmt_result_svc = provide(StatementResultService)
    tactic_result_svc = provide(TacticResultService)
    job_svc = provide(JobService)
    asset_repo = provide(UploadedAssetV1Repo)

    async def assemble_claim_page(self, job_id: str, page: int) -> dict[str, object]:
        """Build one page of claim review data."""

    async def assemble_tactic_page(self, job_id: str, page: int) -> dict[str, object]:
        """Build one page of tactic review data."""

    def _build_combined_statements(
        self, statements: list[StatementItem], results: list[DatabaseItem]
    ) -> list[dict[str, object]]:
        """Join statements with their check results into V1 combined-row shape."""

    def _filter_by_page(self, combined: list[dict[str, object]], page: int) -> list[dict[str, object]]:
        """Filter to requested page (1-indexed)."""

    def _build_category_summary(self, statements: list[StatementItem]) -> dict[str, int]:
        """Count statement_type values across all statements for the job."""

    def _extract_references(self, page_results: list[dict[str, object]]) -> list[dict[str, object]]:
        """Extract ReferenceItems from CRS check details for the page."""

    def _derive_label_status(self, results: list[DatabaseItem]) -> str:
        """Derive overall label substantiation status from label check results."""
```

**Critical join logic:**
```python
CHECK_TYPE_TO_V1_KEY = {
    "cfl": "1B_CFLValidation",
    "label_exact": "1B_LabelResult",
    "crs": "1C_Result",
    "similarity": "1D_SimilarStatements",
    "tnm": "TruthfulNotMisleadingResult",
    "mci": "MCIValidationResult",
}

def _build_combined_statements(self, statements, results):
    # Index results by statement_id
    results_by_stmt: dict[str, list[DatabaseItem]] = {}
    for r in results:
        results_by_stmt.setdefault(r.statement_id, []).append(r)
    
    combined = []
    for stmt in statements:
        # Start with statement fields in V1 shape
        row = {
            "id": stmt.statement_id,
            "Statement": stmt.text,
            "TaxonomyType": stmt.statement_type,
            "Page": int(stmt.page_number) if stmt.page_number else 0,
            "BoundingBox": stmt.bounding_box,
            "SecondaryBoundingBox": stmt.SecondaryBoundingBox,
            "BoundingBoxOrder": stmt.BoundingBoxOrder,
            "Superscript": stmt.Superscript,
            "Footnotes": stmt.Footnotes,
            "statement_check_result_id": stmt.statement_check_result_id,
            "line_bbox": stmt.line_bbox,
        }
        # Merge check results
        for check_result in results_by_stmt.get(stmt.statement_id, []):
            check_type = check_result.get_entity_type()  # "CflResult" etc.
            v1_key = CHECK_TYPE_TO_V1_KEY.get(type_to_key(check_type))
            if v1_key:
                row[v1_key] = check_result.details
        combined.append(row)
    return combined
```

### Handler Integration

```python
@get("/{job_id}/review")
async def get_review(self, trigger, job_id, task="claim", page=1):
    # 1. Try cache (existing)
    # 2. Try legacy S3 (existing V1 fallback)
    # 3. Dynamic assembly from V2 (new)
    if task == "claim":
        payload = await self.assembler().assemble_claim_page(job_id, page)
    else:
        payload = await self.assembler().assemble_tactic_page(job_id, page)
    # 4. Cache for next request
    await self.review_cache().build(job_id, payload, task, page)
    ...
```

### Tests

**File:** `services/job/tests/test_review_assembler.py`

- `test_build_combined_joins_statement_with_results` — 1 statement + 3 check results → 1 combined dict with 3 V1 keys populated
- `test_build_combined_all_check_types` — all 6 check types merge correctly
- `test_build_combined_missing_results_leaves_keys_empty` — statement with no CFL result → `1B_CFLValidation` is None/empty
- `test_filter_by_page` — 5 statements across pages 1-3, filter page 2 → correct subset
- `test_category_summary` — 8 MATERIAL + 15 NON_MATERIAL statements → correct counts
- `test_extract_references` — CRS details contain CitedReferences → extracted correctly
- `test_derive_label_status` — label results with mixed pass/fail → appropriate status
- `test_assemble_claim_page_full_v1_shape` — integration test: all top-level keys present
- `test_assemble_empty_page` — page 99 → empty Statements, zero counts

---

## Key Files

| File | Action | Phase |
|------|--------|-------|
| `services/statement_result/src/statement_result/models.py` | MODIFY — remove duplicated fields | 5A |
| `services/statement_result/tests/` | MODIFY — update for new model shape | 5A |
| `services/job/src/job/review_assembler.py` | NEW — assembler service | 5B |
| `services/job/src/job/handler.py` | MODIFY — add dynamic assembly fallback | 5B |
| `services/job/src/job/__init__.py` | MODIFY — export | 5B |
| `services/job/pyproject.toml` | MODIFY — add statement + statement_result deps | 5B |
| `services/job/tests/test_review_assembler.py` | NEW — tests | 5B |

## Existing Code to Reuse

- `StatementService` — query statements by job: `services/statement/src/statement/service.py`
- `StatementResultService.list_for_job(job_id)` — `services/statement_result/src/statement_result/service.py`
- `TacticResultService.list_for_job(job_id)` — StandardSafetyElements + TCG source
- `ReviewCache.build()` / `.get_url()` — `services/job/src/job/review_cache.py`
- `UploadedAssetV1Repo` — FileName lookup
- `StatementItem` model — `services/statement/src/statement/models.py`

## Verification

```bash
# Phase 5A — model cleanup passes
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/statement_result/tests/ -v

# Phase 5B — assembler tests
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/job/tests/test_review_assembler.py -v

# No regressions in job service
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/job/tests/ -v
```

---

## Phase 5C: V1 Vector Index Dynamic Resolution

### Context

V1 had **per-rco_master_id indexes** in OpenSearch:
- `claim-{rco_master_id}` — claim embeddings for one RCO
- `reference-{rco_master_id}` — reference embeddings for one RCO
- `tcg-{rco_master_id}` — TCG embeddings for one RCO
- `reference-filenames-{rco_master_id}` — reference document filename embeddings for one RCO

V2 currently uses a **single shared collection** ("oss") with three static indexes (`claims`, `references`, `tcg`) and tenant isolation via `rco_master_id` metadata filter.

**The problem:** V1 data lives in per-RCO indexes. During migration/coexistence, the vector repositories need to dynamically point to the V1 index based on the `rco_master_id` from the incoming request.

### What Already Supports This

The `@vector_item` decorator **already supports `{field}` placeholders**:
```python
@vector_item("claim-{rco_master_id}", key_field="doc_id")
```
This resolves the index name from the document's `rco_master_id` field at upsert time. For searches, `format_index_name(rco_master_id=value)` resolves it at query time.

The `ClaimVectorDbService` already receives `rco_master_id` at construction:
```python
def __init__(self, rco_master_id: str | None = None) -> None:
    self._rco_master_id = rco_master_id
```

### Approach: Dual-Mode Index Resolution

The vector services need to operate in two modes:
1. **V2 mode** (current): static index name + metadata filter → `index="claims"`, `filter={rco_master_id: X}`
2. **V1 mode** (new): dynamic per-RCO index name, no metadata filter → `index="claim-{rco_master_id}"`

**Decision point for review:** How should mode be determined?

| Option | Trigger | Pros | Cons |
|--------|---------|------|------|
| A. Config flag | `vector_dbs.mode: v1|v2` in config.yaml | Simple, explicit | Global — can't mix modes per tenant |
| B. VectorDBConfig lookup | Read `VectorDBConfigItem` for the RCO — if it has per-RCO index names, use V1 mode | Per-tenant granularity, migration-friendly | Extra DB read per request |
| C. Index-existence probe | Try V1 index first, fall back to V2 | Zero config needed | Latency on miss, fragile |

**Recommendation: Option B** — The `VectorDBConfigV1Item` already stores `claim_index_name`, `reference_index_name`, `tcg_index_name` per RCO. If these are populated, use them as the target indexes. If empty/absent, fall back to V2 static indexes. This naturally supports gradual migration: as each RCO's data migrates to the unified V2 indexes, its config is cleared and it switches to V2 mode.

### Implementation

**Modify `ClaimVectorDbService` (and equivalent for reference/tcg):**

```python
class ClaimVectorDbService(Service, VectorDbServiceBase, ObservableMixin):
    repo = provide(ClaimVectorDbRepo)
    vectordb_config_svc = provide(VectorDBConfigService)  # NEW dep

    def __init__(self, rco_master_id: str | None = None) -> None:
        self._rco_master_id = rco_master_id
        self._resolved_index: str | None = None  # Lazy-resolved

    async def _resolve_index(self) -> str | None:
        """Resolve V1 per-RCO index name, or None for V2 default."""
        if self._resolved_index is not None:
            return self._resolved_index
        if not self._rco_master_id:
            return None
        config = await self.vectordb_config_svc().get_for_rco(self._rco_master_id)
        if config and config.claim_index_name:
            self._resolved_index = config.claim_index_name
            return self._resolved_index
        return None

    async def search(self, query, k=10, threshold=None, filter=None, **filter_kwargs):
        q = VectorDBQuery(query=query, k=k, threshold=threshold, filter=filter)
        
        v1_index = await self._resolve_index()
        if v1_index:
            # V1 mode: target per-RCO index, no metadata filter needed
            q.index_name = v1_index
        else:
            # V2 mode: shared index + metadata filter
            q.add_filter(rco_master_id=self._rco_master_id)
        
        if filter_kwargs:
            q.add_filter(**filter_kwargs)
        return await self.repo().search(q)
```

### Files to Modify

| File | Change |
|------|--------|
| `services/claim_vector_db/src/claim_vector_db/service.py` | Add dynamic index resolution |
| `services/reference_vector_db/src/reference_vector_db/service.py` | Same pattern |
| `services/tcg_vector_db/src/tcg_vector_db/service.py` | Same pattern |
| `services/claim_vector_db/pyproject.toml` | Add `vectordb_config` dependency |
| `services/reference_vector_db/pyproject.toml` | Add `vectordb_config` dependency |
| `services/tcg_vector_db/pyproject.toml` | Add `vectordb_config` dependency |
| `services/vectordb_config/src/vectordb_config/service.py` | Add `get_for_rco()` method if missing |

### Tests

- `test_search_uses_v1_index_when_config_has_claim_index_name` — config with `claim_index_name="claim-rco-123"` → queries that index
- `test_search_falls_back_to_v2_filter_when_no_config` — no vectordb config → uses metadata filter
- `test_search_falls_back_to_v2_filter_when_index_name_empty` — config exists but `claim_index_name=""` → V2 mode
- `test_index_resolution_cached_per_instance` — second search reuses resolved index (no re-query)

### Open Questions for Review

1. **Does `VectorDBQuery` support an `index_name` override?** The `maestro_vectordb` framework may need a small extension to allow per-query index targeting. Need to verify.
2. **Should the resolved index be cached at the service instance level or per-request?** Current design caches on the instance (Factory provider creates one per request anyway).
3. **Migration direction**: When migrating V1→V2, do we reindex data from per-RCO indexes into the shared collection? Or do we keep both and let the resolution logic handle routing forever?

---

## Phase 5D: Filename Vector DB Service

### Context

V1 had a **separate filename vector index** (`reference-filenames-{rco_master_id}`) that indexed reference document filenames as embeddings. This enabled the Reference Check (CRS) to resolve cited reference names to actual documents via semantic similarity before scoping the content search.

V2 currently has NO filename vector service — only `claim_vector_db`, `reference_vector_db`, and `tcg_vector_db`. The `filename_index_name` field exists on `VectorDBConfigItem` but is marked deprecated. **Per user direction: this must be restored as a full V2 service matching V1 functionality.**

### What It Does

1. **Indexes:** Reference document filenames (one vector per document: filename text → embedding)
2. **Queried by:** Reference Check service — given a citation name from a statement's footnotes, find the matching reference document(s)
3. **Returns:** Document identifiers (`document_id`, `veeva_id`, `filename`, `s3_file_key_resources`) that the CRS check then uses to scope its content search to the correct files

### V1 Flow (to replicate)

```
Statement cites "Ref 1" → Footnote says "HUMIRA PI 2023"
  → Search filename index for "HUMIRA PI 2023" (semantic match)
  → Returns: {filename: "humira_pi_v12.pdf", document_id: "doc-123", ...}
  → CRS content search scoped to source="humira_pi_v12.pdf" in reference index
```

### Implementation

**New service:** `services/filename_vector_db/`

**Model:**
```python
class FilenameMetadata(BaseModel):
    model_config = ConfigDict(frozen=True, extra="allow")

    document_id: str = Field(default="", description="Internal document UUID")
    veeva_id: str = Field(default="", description="Veeva document identifier")
    version_id: str = Field(default="", description="Document version identifier")
    rco_master_id: str = Field(default="", description="RCO master record UUID")
    s3_file_key_resources: str = Field(default="", description="S3 key path for the resource")
    is_label: bool = Field(default=False, description="Whether this is a label document")


@vector_item("filenames", key_field="doc_id")
class FilenameVectorDbDoc(VectorItem):
    """Filename vector document — one per reference document.

    The `content` field contains the document filename/title as the text
    that gets embedded. Searches match citation names to document filenames.
    """

    doc_id: str = Field(default="", description="Document identifier")
    rco_master_id: str = Field(description="Tenant identifier")
    metadata: FilenameMetadata = Field(default_factory=FilenameMetadata, description="Document metadata")
```

**Service:**
```python
class FilenameVectorDbRepo(VectorRepository[FilenameVectorDbDoc]):
    service_name: ClassVar[str] = "filename_vector_db_repo"
    resource_name: ClassVar[str] = "oss"


class FilenameVectorDbService(Service, VectorDbServiceBase, ObservableMixin):
    service_name: ClassVar[str] = "filename_vector_db"
    service_provider_type: ClassVar[type[providers.Provider[object]]] = providers.Factory

    repo = provide(FilenameVectorDbRepo)

    def __init__(self, rco_master_id: str | None = None) -> None:
        self._rco_master_id = rco_master_id

    async def search(self, query: str, k: int = 5, ...) -> list[FilenameVectorDbDoc]:
        """Search for reference documents by filename similarity."""
        q = VectorDBQuery(query=query, k=k, threshold=threshold, filter=filter)
        q.add_filter(rco_master_id=self._rco_master_id)
        return await self.repo().search(q)

    async def upsert(self, documents: list[FilenameVectorDbDoc]) -> None:
        await self.repo().upsert(documents)

    async def delete(self, ids: list[str]) -> None:
        await self.repo().delete(ids)
```

**Dynamic V1 index resolution** (same pattern as 5C): If `VectorDBConfigItem.filename_index_name` is populated for the RCO, use that as the target index. Otherwise use the V2 static `"filenames"` index + metadata filter.

### Files to Create/Modify

| File | Action |
|------|--------|
| `services/filename_vector_db/` | NEW — full service package (models, service, __init__, pyproject.toml, tests/) |
| `services/filename_vector_db/src/filename_vector_db/models.py` | NEW — `FilenameVectorDbDoc` + `FilenameMetadata` |
| `services/filename_vector_db/src/filename_vector_db/service.py` | NEW — `FilenameVectorDbService` + `FilenameVectorDbRepo` |
| `services/filename_vector_db/pyproject.toml` | NEW — deps on maestro-vectordb, vector_db_service_base, vectordb_config |
| `services/vectordb_config/src/vectordb_config/models.py` | MODIFY — un-deprecate `filename_index_name` field description |
| `.maestro/config.yaml` | MODIFY — add `filenames` vector_dbs instance (via maestro CLI) |

### Integration with Reference Check

The `reference_check` service will use `FilenameVectorDbService` in its cascade:
1. Extract cited reference names from statement footnotes
2. Search filename index for each cited name → get `filename` / `document_id`
3. Use returned filenames as `source` filter in the main `ReferenceVectorDbService` content search

### Tests

- `test_search_returns_matching_filenames` — index 3 docs, search "humira PI" → returns the matching doc
- `test_search_filters_by_rco_master_id` — two tenants, each sees only their docs
- `test_upsert_and_search_round_trip` — upsert a doc, search for its name → found
- `test_v1_index_resolution` — when `filename_index_name` is set, queries that index directly

### Verification

```bash
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/filename_vector_db/tests/ -v
```

---

## Scope: 13 V1 Models

| # | Service | Source | Key Rename | Notable Transforms |
|---|---------|--------|------------|-------------------|
| 1 | role | PG | `id` → `role_id` | Add `system` field to V2 |
| 2 | comment | DynamoDB | `id` → `comment_id` | `comment` → `text`, `timestamp` → `created_at` |
| 3 | organization | PG | `id` → `organization_id` | `regions` JSONB list → normalized `list[str]` |
| 4 | geography | PG | `id` → `geography_id` | Near 1:1 mapping |
| 5 | brand | PG | `id` → `brand_id` | — |
| 6 | llm_config | PG | `id` → `llm_config_id` | — |
| 7 | system_config | PG | `id` → `system_config_id` | — |
| 8 | indication | PG | `id` → `indication_id` | Add 3 missing fields to V2 |
| 9 | rule | PG | `id` → `rule_id` | `rule_name` in V1 maps to `name` in V2 |
| 10 | vectordb_config | PG | `id` → `vectordb_config_id` | `type` → `provider`; add `filename_index_name` to V2 |
| 11 | master_table | PG | `id` → `master_table_id` | Add `veeva_config` to V2 |
| 12 | prompt | PG | `id` → `prompt_id` | — |
| 13 | prompt (version) | PG | `id` stays `id` | Separate version chain `"prompt_version"` |

---

## Pre-requisite: V2 Changes

### V2 Canonical Field Gaps

These V2 models must be supersets of their V1. Fix before implementing V1:

| Service | File | Fields to Add |
|---------|------|---------------|
| role | `services/role/src/role/models.py` | `system: str`, `updated_by: str` |
| indication | `services/indication/src/indication/models.py` | `launch_date_max_months_allowed: int`, `associated_references: str`, `template_checks_csv: str` |
| vectordb_config | `services/vectordb_config/src/vectordb_config/models.py` | Un-deprecate `filename_index_name` (field exists, just update description) |
| master_table | `services/master_table/src/master_table/models.py` | `veeva_config: dict[str, object]` |
| rule | `services/rule/src/rule/models.py` | `rule_name: str`, `updated_by: str` |

### V2 Page Numbering: Switch to 4-Digit Zero-Padded Directories

V1 uses `page_images/0014.png`. V2 currently uses `pages/14/image.png`. Align V2 to 4-digit: `pages/0014/image.png`.

**How**: `@file_item` uses `template.format(**data)` — Python format specs work directly on int fields.

**Files to change:**

| File | Current | New |
|------|---------|-----|
| `services/resource_files/src/resource_files/_pipeline_inputs.py` (line 41) | `path="{parent_base_path}/pages/{page_number}/"` | `path="{parent_base_path}/pages/{page_number:04d}/"` |
| `services/resource_files/src/resource_files/_pipeline_inputs.py` (line 101) | `filename="page_{page_number}.json"` | `filename="page_{page_number:04d}.json"` |

**Tests to update** (hardcoded path expectations):

| File | Change |
|------|--------|
| `services/resource_files/tests/test_thumbnail_annotated.py` | `pages/3/` → `pages/0003/` |
| `services/asset/tests/test_handler_store_wiring.py` | `pages/1/` → `pages/0001/` |
| `services/asset/tests/test_service_navigation.py` | `pages/3/` → `pages/0003/` |
| `services/aot_pipeline/tests/test_init_step.py` | `pages/1/` → `pages/0001/` |

**No handler changes needed** — handlers use `pages_prefix` (directory listing), not individual page paths.

---

## Phase 1: Pilot (role + comment)

Prove the pattern on 2 entities before applying broadly.

### 1A — `role` (simplest PG entity)

**Files to create/modify:**

1. `services/role/src/role/models.py` — Add `system` and `updated_by` fields to `RoleItem`; add `@versioned_model` decorator + inline `_RoleV1Adapter`
2. `services/role/src/role/models_v1.py` — NEW: `RoleV1Item` with PG shape
3. `services/role/src/role/__init__.py` — Export `RoleV1Item`
4. `services/role/tests/test_versioning.py` — NEW: versioning chain tests

**V1 Model shape (conversion only — no @database_item):**
```
RoleV1Item: id, name, description, system, created_by, updated_by
```

**Adapter logic:**
- forward: `id` → `role_id` + `id` (mirror)
- backward: `role_id` → `id`, filter to V1 fields

**API output contract (what frontend expects):**
```json
{"id": "uuid", "name": "Admin", "description": "...", "system": "admin"}
```
The handler already does `role.model_dump()` which includes all fields. Adding `system` to V2 ensures it's in the response.

### 1B — `comment` (DynamoDB V1)

**Files to create/modify:**

1. `services/comment/src/comment/models.py` — Add `@versioned_model` + `_CommentV1Adapter`
2. `services/comment/src/comment/models_v1.py` — NEW: `CommentV1Item` with DynamoDB shape
3. `services/comment/src/comment/__init__.py` — Export `CommentV1Item`
4. `services/comment/tests/test_versioning.py` — NEW

**V1 Model shape (conversion only — no @database_item):**
```
CommentV1Item: id, comment, comment_type ("JOB"|"STATEMENT"), user_id, job_id, statement_id, timestamp (ISO str), metadata (dict)
```

**Adapter logic:**
- forward: `id` → `comment_id`, `comment` → `text`, `timestamp` → `created_at` (handle both epoch-int and datetime via field_validator), normalize `comment_type` to lowercase
- backward: reverse all renames, coerce `created_at` datetime → ISO string for `timestamp`

**Validate pilot:** Run tests, verify adapters round-trip, verify handler responses still match frontend expectations.

---

## Phase 2: Simple PG Entities (5 services)

After pilot passes, implement these near-1:1 mappings in parallel:

### 2A — `geography`
- V1: `id, region, language, address, regulatory_body, is_active, region_slug, created_by`
- Rename: `id` → `geography_id`
- Frontend expects: `{"id": "...", "region": "Japan", "language": "...", ...}`

### 2B — `organization`
- V1: `id, name, org_slug, base_path, status, description, industry, logo_url, logo_filename, welcome_screen_image_url, welcome_screen_image_filename, regions (list[dict]), created_by`
- Rename: `id` → `organization_id`
- Note: V1 `regions` is raw JSONB (list of dicts with `id`+`is_active`). Forward adapter passes through — V2 field_validator normalizes.
- Frontend expects: `{"id": "...", "name": "...", "regions": [...], "total_brands": N, ...}`

### 2C — `brand`
- V1: `id, organization_id, name, generic_names, description, alternative_names (dict), golden_name_check (dict), regulatory_classification, black_box_warning, is_active, brand_type, copyright, correspondence_address, created_by`
- Rename: `id` → `brand_id`
- Frontend expects: `{"id": "...", "name": "...", "organization_id": "...", "has_black_box_warning": bool, ...}`

### 2D — `llm_config`
- V1: `id, model_type, model_name, config (dict), config_name, model_provider, api_key_ref, parameters, is_active, created_by`
- Rename: `id` → `llm_config_id`

### 2E — `system_config`
- V1: `id, config_type, config_name, description, config (dict), is_active, is_default, created_by`
- Rename: `id` → `system_config_id`
- Frontend expects: `{"id": "...", "config_type": "rate_limiter", "config": {...}, ...}`

---

## Phase 3: Complex PG Entities (5 services)

### 3A — `indication`
- First add missing V2 fields: `launch_date_max_months_allowed`, `associated_references`, `template_checks_csv`
- V1: All 30+ PG fields. `launch_date` as ISO date string.
- Rename: `id` → `indication_id`
- Frontend expects: `{"id": "...", "name": "...", "launch_date_max_months_allowed": 24, ...}`

### 3B — `rule`
- First add V2 fields: `rule_name`, `updated_by`
- V1: `id, rco_master_id, brand_name, indication_name, tactic_type, audience, rule_name, rule_value, rule_description, is_active, created_by, updated_by`
- Renames: `id` → `rule_id`, `rule_name` → `name` (or keep both as aliases)
- Frontend expects: `{"id": "...", "rule_name": "Privacy", "rule_value": "...", ...}`
- Note: Frontend uses `rule_name` — V2 has `name`. backward() must emit `rule_name`.

### 3C — `vectordb_config`
- First add V2 field: `filename_index_name`
- V1: `id, type, name, claim_index_name, reference_index_name, tcg_index_name, filename_index_name, config (dict), is_active, created_by`
- Renames: `id` → `vectordb_config_id`, `type` → `provider`

### 3D — `master_table`
- First add V2 field: `veeva_config: dict[str, object]`
- V1: `id, brand_id, indication_id, geography_id, llm_config_id, vectordb_config_id, checks_id, organization_id, version (int), is_active, enabled_features (dict), description, veeva_config (dict), created_by`
- Rename: `id` → `master_table_id`

### 3E — `prompt` (2 models)
- **PromptV1Item**: `id, rco_master_id, name, description, status, current_version_id, is_active, created_by`
  - Rename: `id` → `prompt_id`
  - Version chain: `"prompt"`
- **PromptVersionV1Item**: `id, prompt_id, version (int), content, version_metadata (dict), is_active, llm_config_id, created_by`
  - Key stays `id` (no rename needed if V2 also uses `id`)
  - Version chain: `"prompt_version"`
  - Need to check V2 prompt models first

---

## Phase 4: Validation

1. Run `UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/{role,comment,organization,geography,brand,llm_config,system_config,indication,rule,vectordb_config,master_table,prompt}/tests/ -v`
2. Verify every V2 canonical passes superset test (no V1 field missing)
3. Verify adapters round-trip: `backward(forward(v1)) ≈ v1` for all fields
4. Verify handler responses include `id` field (frontend contract)
5. Spot-check 2-3 handlers to confirm `model_dump()` output includes newly added fields

---

## File Template Per Entity

```
services/<svc>/src/<svc>/models_v1.py      — NEW: @versioned_model("name", version="v1") — conversion shape only, NO @database_item
services/<svc>/src/<svc>/models.py         — MODIFIED: add @versioned_model("name", version="v2", previous=V1, adapter=...)
services/<svc>/src/<svc>/__init__.py       — MODIFIED: export V1Item
services/<svc>/tests/test_versioning.py    — NEW: 8-10 tests (metadata, chain, forward, backward, superset)
```

V1 models use `@versioned_model` ONLY. They are NOT database items — they define the legacy field shape for adapter conversion. Data flows through `forward()` → V2 canonical → stored with V2 PK/SK patterns.

---

## Naming Conventions

| Entity | V1 Class | Chain Name | Storage |
|--------|----------|------------|---------|
| role | `RoleV1Item` | `"role"` | No storage — conversion shape only |
| comment | `CommentV1Item` | `"comment"` | No storage — conversion shape only |
| organization | `OrganizationV1Item` | `"organization"` | No storage — conversion shape only |
| geography | `GeographyV1Item` | `"geography"` | No storage — conversion shape only |
| brand | `BrandV1Item` | `"brand"` | No storage — conversion shape only |
| llm_config | `LLMConfigV1Item` | `"llm_config"` | No storage — conversion shape only |
| system_config | `SystemConfigV1Item` | `"system_config"` | No storage — conversion shape only |
| indication | `IndicationV1Item` | `"indication"` | No storage — conversion shape only |
| rule | `RuleV1Item` | `"rule"` | No storage — conversion shape only |
| vectordb_config | `VectorDBConfigV1Item` | `"vectordb_config"` | No storage — conversion shape only |
| master_table | `MasterTableV1Item` | `"master_table"` | No storage — conversion shape only |
| prompt | `PromptV1Item` | `"prompt"` | No storage — conversion shape only |
| prompt_version | `PromptVersionV1Item` | `"prompt_version"` | No storage — conversion shape only |

---

## Reference Files

- **Pattern reference (adapter style)**: `services/feedback/src/feedback/adapters.py` — `forward()`/`backward()` with field renames via `model_dump()` + pop/rename
- **Pattern reference (V2 wiring)**: `services/user/src/user/models.py` — `@versioned_model("user", version="v2", previous=UserV1Item, adapter=...)`
- **Pattern reference (tests)**: `services/user/tests/test_versioning.py`
- **V1 base class**: `BaseModel` (from pydantic) — NOT `DatabaseItem`. V1 models are conversion shapes, never stored.
- **V2 base class**: `DatabaseItem` with `@database_item(...)` — stored in single DynamoDB table
- **Framework source**: `maestro_core/versioning/model_registry.py` shows V1 as `BaseModel` and V2 as `DatabaseItem`
- **Frontend response contract**: handlers use `{**item.model_dump(), "id": item.entity_id}` — this produces the V1 shape frontends expect

---

## Key Design Decisions

1. **Single-table design**: V2 uses ONE DynamoDB table with PK prefix grouping (`DIM#`, `JOB#`, `RCO#`, `ORG#`, `USER#`) to enable efficient cross-entity queries within a partition. V1 (rco-base) used separate tables per entity with flat `id` keys — no cross-entity optimization.
2. **V1 models are NOT database items**: V1 models define the legacy field shape for adapter conversion only. They have NO `@database_item` decorator and NO PK/SK patterns. Data enters as V1 shape → `forward()` adapter → V2 canonical → stored with V2 PK/SK in the single table. V1 is never persisted.
3. **Audit fields**: V1 models declare `created_by: str` explicitly as a field (since they're `BaseModel`, not `DatabaseItem`). V2 gets `created_at`, `updated_at`, `deleted_at` from `DatabaseItem` base.
4. **JSONB fields**: Keep as `dict[str, object]` on V1 (matching PG JSONB column type)
5. **Response compatibility**: The existing handler pattern (`model_dump() + "id"`) already produces V1 output shape — no handler changes needed as long as V2 models are proper supersets
6. **`rule_name` → `name` conflict**: V1 uses `rule_name`, V2 uses `name`. Keep both on V2 (V2 `name` is display name; add `rule_name: str` as an alias/mirror). backward() emits `rule_name` for frontend.
7. **Eliminate S3 result caching (V2 goal)**: V1 pre-computes and caches `get_review_{task}_page{N}.json.gz` files in S3 at job completion — the `get_review` Lambda just returns a presigned URL to the cached file. V2 eliminates this S3 dependency: results are stored as individual V2 canonical items in DynamoDB (one `StatementResultItem` per statement, one `TacticResultItem` per job), and the `get_review` equivalent handler **dynamically assembles** the V1 response shape on-the-fly by querying + transforming V2 items. This means:
   - V2 services (`StatementResultService`, `TacticResultService`) must support efficient per-page queries (partition key `JOB#{job_id}`, filter by `page`)
   - A **response assembler** (service or handler layer) must convert V2 canonical items → V1 `StatementDataModel`/`TacticResult` shape at request time
   - The V1 field aliases (`1B_CFLValidation`, `1C_Result`, `1D_SimilarStatements`, `TruthfulNotMisleadingResult`, `MCIValidationResult`) must be produced by the assembler — these are the keys the frontend reads
   - Golden data (ISI/GSS/Indication URLs) is still resolved from S3 presigned URLs since those are actual PDF files, not cached results
   - `get_static_doc_data` (category summaries, per-page counts) can also be computed dynamically from V2 items rather than pre-cached
   - `dimensions.json` remains in S3 (it's a pipeline output, not a cached aggregate)
   - **Migration path**: During transition, V2 can support BOTH modes — serve from S3 cache if available (for migrated V1 data), fall back to dynamic assembly for new V2-native jobs. Once migration is complete, S3 caching is fully removed.

---

## Single-Table Design & PK/SK Strategy

### V2 Target: Single Table with PK Prefix Grouping

All entities live in ONE DynamoDB table. PK prefix determines the entity scope; different SKs differentiate items within a partition:

| PK Prefix | Groups | Enables |
|-----------|--------|---------|
| `DIM#ROLE` | All roles | Scan all roles in one query |
| `DIM#GEOGRAPHY` | All geographies | Scan all geographies |
| `DIM#INDICATION` | All indications | Scan all indications |
| `DIM#ORGANIZATION` | All organizations | Scan all organizations |
| `DIM#LLM_CONFIG` | All LLM configs | Scan all configs |
| `DIM#SYSTEM_CONFIG` | All system configs | Scan by config_type via SK |
| `JOB#{job_id}` | Comments, stmt results, tactic results | Get everything for a job |
| `RCO#{rco_master_id}` | Rules, prompts, vectordb_config, master_table | Get all config for an RCO |
| `ORG#{organization_id}` | Brands under an org | Get all brands for an org |
| `USER#{user_id}` | User-role assignments | Get all roles for a user |

### V1 Actual: Separate Tables with Flat Keys (from AWS DynamoDB)

Verified via `aws dynamodb describe-table` against `uat-abbvie-*` tables:

| Table | PK | SK | GSIs |
|-------|----|----|------|
| `uat-abbvie-comments` | `id` (HASH) | — | — |
| `uat-abbvie-users` | `id` (HASH) | — | — |
| `uat-abbvie-jobs` | `id` (HASH) | — | — |
| `uat-abbvie-indications` | `id` (HASH) | — | — |
| `uat-abbvie-statements` | `id` (HASH) | — | — |
| `uat-abbvie-statement-results` | `id` (HASH) | — | — |
| `uat-abbvie-tactic-results` | `id` (HASH) | — | — |
| `uat-abbvie-assets` | `id` (HASH) | — | — |
| `uat-abbvie-products` | `id` (HASH) | — | — |
| `uat-abbvie-user-feedback` | `id` (HASH) | — | — |
| `uat-abbvie-mdm-feedback` | `id` (HASH) | — | — |
| `uat-abbvie-extracted-references` | `id` (HASH) | — | — |
| `uat-abbvie-master-table` | `id` (HASH) | — | GSI: `brand_id` + `indication_id` |
| `uat-abbvie-job-queue` | `job_id` (HASH) | — | GSIs: status/pipeline/idempotency |
| `uat-abbvie-prepare-realtime-requests` | `request_id` (HASH) | — | GSI: status+created_at |
| `uat-abbvie-revoked-sessions` | `token_hash` (HASH) | — | — |
| `uat-abbvie-audit-log` | `id` (HASH) | `occurred_at` (RANGE) | GSIs: audit_type, job_id, master_table_id |
| `uat-abbvie-reference-documents` | `id` (HASH) | `version_id` (RANGE) | 6 GSIs (veeva_id, filename, status, etc.) |
| `uat-abbvie-afd-documents` | `id` (HASH) | `version_id` (RANGE) | 6 GSIs (veeva_id, filename, status, etc.) |
| `uat-abbvie-uploaded-asset-table` | `id` (HASH) | — | GSIs: AssetStatus, rco_master_id |

### Actual Item Shapes (from `abbvie-dev-*` scans)

**users**: `{id, email, name, password, role, business_function?, metadata?}`
**job-queue**: `{job_id, created_at, filename, group_id, job_payload, pipeline, started_at, state_machine_arn, execution_arn, status, status_history, updated_at}`
**statement-results**: `{id, FileName, CategorySummary, LabelSubstantiationStatus, LastReviewed, PageCount, References, StandardSafetyElements, TCGItems, Visual_Elements}`

### Implications for V1 Models

1. **PG-origin entities** (role, org, brand, geography, indication, rule, system_config, llm_config, vectordb_config, master_table, prompt): Never existed in DynamoDB. V1 models are `@versioned_model` shapes for adapter conversion only — they define the PG field structure so the adapter can map to V2 canonical form.

2. **DynamoDB-origin entities** (comment, user, feedback): V1 models represent the actual flat-key DynamoDB shape. The original tables use simple `id` (HASH) with no sort key.

3. **Storage**: V1 data is NOT stored in V1 form. All data flows through `forward()` adapter → V2 canonical → stored with V2 PK/SK patterns in the single table. The V1 model exists purely for the versioning chain (inbound conversion + backward() for API responses).


## API Response Contracts (Frontend Expectations)

The `backward()` adapter for each entity must produce output matching what the frontend currently receives. V2 handlers use `{**item.model_dump(), "id": item.entity_id}` to produce V1-compatible responses.

### Per-Entity Response Shapes

#### Organization
```json
{
  "id": "uuid",
  "name": "Abbvie",
  "org_slug": "org-001",
  "base_path": "string|null",
  "status": "active",
  "description": "string|null",
  "industry": "string|null",
  "logo_url": "string|null",
  "logo_filename": "string|null",
  "welcome_screen_image_url": "string|null",
  "welcome_screen_image_filename": "string|null",
  "regions": [{"id": "uuid", "is_active": true}],
  "created_by": "string|null",
  "created_at": "ISO 8601|null",
  "updated_at": "ISO 8601|null"
}
```
V2 handler adds: `total_brands`, `total_indications`, `total_geographies` (computed, not stored).

#### Brand
```json
{
  "id": "uuid",
  "organization_id": "uuid",
  "name": "Xeljanz",
  "drug_name": "string",
  "generic_names": "string",
  "description": "string|null",
  "alternative_names": {},
  "golden_name_check": {},
  "regulatory_classification": "string",
  "black_box_warning": "string",
  "is_active": true,
  "brand_type": "string",
  "copyright": "string|null",
  "correspondence_address": "string|null",
  "created_by": "string|null"
}
```

#### Geography
```json
{
  "id": "uuid",
  "region": "Japan",
  "language": "Japanese",
  "address": "string|null",
  "regulatory_body": "PMDA",
  "is_active": true,
  "region_slug": "japan",
  "created_by": "string|null"
}
```

#### Indication
```json
{
  "id": "uuid",
  "name": "Rheumatoid Arthritis",
  "description": "string|null",
  "is_active": true,
  "launch_date": "2020-01-15",
  "launch_date_max_months_allowed": 24,
  "associated_references": "string|null",
  "template_checks_csv": "string|null",
  "created_by": "string|null"
}
```
V1 also returns `indication_text` (alias for `name`) in the rco_apis `get_indications` endpoint.

#### Role
```json
{
  "id": "uuid",
  "name": "Admin",
  "description": "Full admin access",
  "system": "jedai",
  "is_active": true,
  "created_by": "string|null",
  "updated_by": "string|null"
}
```

#### Rule
```json
{
  "id": "uuid",
  "rco_master_id": "uuid",
  "brand_name": "Xeljanz",
  "indication_name": "RA",
  "tactic_type": "email",
  "audience": "hcp",
  "rule_name": "Privacy Statement",
  "rule_value": "Required",
  "rule_description": "string|null",
  "description": "string|null",
  "check_id": "string|null",
  "is_active": true,
  "config": {},
  "created_by": "string|null",
  "updated_by": "string|null"
}
```
Note: Frontend uses `rule_name`. V2 `name` field maps to/from V1 `rule_name`.

#### LLM Config
```json
{
  "id": "uuid",
  "model_type": "chat",
  "model_name": "gpt-4",
  "config": {"temperature": 0.7, "max_tokens": 4096},
  "config_name": "default-gpt4",
  "model_provider": "openai",
  "api_key_ref": "string|null",
  "parameters": "string|null",
  "is_active": true,
  "created_by": "string|null"
}
```

#### System Config
```json
{
  "id": "uuid",
  "config_type": "rate_limiter",
  "config_name": "default-rate-limiter",
  "description": "string|null",
  "config": {"requests_per_minute": 60, "burst": 10},
  "is_active": true,
  "is_default": false,
  "created_by": "string|null"
}
```

#### VectorDB Config
```json
{
  "id": "uuid",
  "type": "opensearch",
  "name": "default-vectordb",
  "claim_index_name": "claim-xeljanz-ra-us",
  "reference_index_name": "reference-xeljanz-ra-us",
  "tcg_index_name": "tcg-xeljanz-ra-us",
  "filename_index_name": "reference-filenames-xeljanz",
  "config": {"endpoint": "https://...", "region": "us-east-1"},
  "is_active": true,
  "created_by": "string|null"
}
```
Note: V1 uses `type`, V2 uses `provider`. backward() must emit `type`.

#### Master Table
```json
{
  "id": "uuid",
  "brand_id": "uuid",
  "indication_id": "uuid",
  "geography_id": "uuid",
  "llm_config_id": "uuid|null",
  "vectordb_config_id": "uuid|null",
  "checks_id": "uuid|null",
  "organization_id": "uuid",
  "version": 1,
  "is_active": true,
  "enabled_features": {"feature_a": true},
  "description": "string|null",
  "veeva_config": {"vault_id": "...", "connection_id": "..."},
  "created_by": "string|null"
}
```

#### Prompt
```json
{
  "id": "uuid",
  "rco_master_id": "uuid",
  "name": "CFL Validation Prompt",
  "description": "string|null",
  "status": "active",
  "current_version_id": "uuid|null",
  "is_active": true,
  "created_by": "string|null"
}
```

#### Prompt Version
```json
{
  "id": "uuid",
  "prompt_id": "uuid",
  "version": 3,
  "content": "You are a compliance validator...",
  "version_metadata": {"author": "...", "notes": "..."},
  "is_active": true,
  "llm_config_id": "uuid|null",
  "created_by": "string|null"
}
```

#### Comment
```json
{
  "id": "uuid",
  "comment": "This statement needs review",
  "comment_type": "JOB",
  "user_id": "email@example.com",
  "job_id": "uuid",
  "statement_id": "uuid|null",
  "timestamp": "2024-01-15T10:30:00Z",
  "metadata": {}
}
```
Note: V1 uses `comment` (text), `timestamp` (ISO string). V2 uses `text`, `created_at` (datetime).

### V1 API List Response Wrappers

| Endpoint | Wrapper Format |
|----------|---------------|
| `get_brands` | `{"brands": [...], "total": N, "org_id": "...", "region_id": "..."}` |
| `get_indications` | `{"indications": [...], "total": N, "brand_id": "..."}` |
| `get_rco_master_id` | `{"rco_master_id": "uuid|null", "found": bool}` |
| `get_review` | Complex: statements + tactic results + presigned URLs + scale factors |
| `get_statements` | `{"statements": [...], "has_more": bool, "pagination": {"next_token": "..."}}` |
| `get_comments` | Direct array `[{...}, {...}]` |
| V2 admin handlers | `PaginatedResponse: {"items": [...], "total": N, "skip": N, "limit": N}` |

### V1 rco_apis Endpoints (FastAPI on Lambda)

| Path | Method | Purpose | Key Response Fields |
|------|--------|---------|-------------------|
| `/api/v1/welcome-image` | GET | Presigned logo/welcome URLs | `logo_url`, `img_url`, `ttl_seconds` |
| `/api/v1/get_brands` | GET | Brands for org+region | `brands[{id, name}]`, `total` |
| `/api/v1/get_indications` | GET | Indications for brand | `indications[{id, indication_text}]`, `total` |
| `/api/v1/get_rco_master_id` | GET | Resolve org+region+brand+indication → RCO ID | `rco_master_id`, `found` |
| `/api/v1/get_rco_master_ids` | GET | All RCO IDs for org+region | `rco_master_ids[]`, `total` |
| `/api/v1/get_brand_indication` | POST | Batch resolve RCO IDs → names | `items[{rco_master_id, brand_name, indication_name}]` |
| `/api/v1/update-document-status` | POST | Pipeline status callback | `success`, `document_id`, `old_status`, `new_status` |
| `/api/v1/document-status/{rco}/{type}` | GET | Document processing status | `document_id`, `processing_status` |
| `/api/v1/get_enabled_checks` | GET | Effective check config | `effective_checks: {check_id: bool}` |
| `/api/v1/get_details_admin_portal` | GET | Org/region details | `organization: {...}`, `region: {...}` |
| `/api/v1/tenants/{org_slug}/{region_slug}/bootstrap` | GET | Tenant context + branding | `tenant: {org, region}`, `branding: {logo_url, ...}` |
| `/api/v1/jedai-profile` | GET | User role/permissions for SSO | `jedai_role`, `permissions[]`, `organization_ids[]` |

---

## S3 Artifact Schemas

### page_results/page_{NNNN}.json
```json
{
  "page_num": 0,
  "total_pages": 12,
  "elements": [
    {
      "Document": "job-uuid",
      "Page": 0,
      "BoundingBox": {"x1": 0.1, "y1": 0.2, "x2": 0.9, "y2": 0.3},
      "DocLayoutClass": "plain text",
      "Type": "TEXT",
      "SubType": null,
      "DocumentType": "email",
      "Audience": "HCP",
      "Markdown": "LLM-generated markdown|null",
      "GPTClassification": "null|string",
      "GPTClassificationReasoning": "null|string",
      "ImageDescription": "null|string",
      "Text": "Extracted text content",
      "AFD_Date": "null|string",
      "BDA_Reading_Order": 5,
      "Y1": 0.2,
      "Index_column": 3,
      "hierarchical_source": "standalone_parent|preserved_parent|child_BLOB_N_of_parent_id",
      "parent_id": "uuid|null",
      "is_pdfium_stitched": false,
      "SecondaryBoundingBox": null,
      "element_id": "uuid",
      "bounding_box": {"x1": 0.1, "y1": 0.2, "x2": 0.9, "y2": 0.3},
      "slice_id": "null|string",
      "global_reading_order": 5
    }
  ]
}
```

### dimensions.json
```json
{
  "pages": [
    {
      "page_num": 0,
      "original_width": 1700,
      "original_height": 2200,
      "display_width": 850,
      "display_height": 1100,
      "scale_factor_x": 0.5,
      "scale_factor_y": 0.5,
      "pre_compression_width": 1700,
      "pre_compression_height": 2200,
      "compression_scale_x": 1.0,
      "compression_scale_y": 1.0
    }
  ]
}
```

### page_manifest_v1.json
```json
{
  "page_count": 12,
  "pages": [
    {"page_num": 0, "status": "success", "s3_path": "string|null", "error": null}
  ]
}
```

### bda_combined_result_json/bda_combined_result.json
```json
{
  "pages": [
    {"page_num": 0, "asset_metadata": {"document_name": "...", "document_type": "..."}}
  ],
  "elements": [
    {
      "id": "uuid",
      "page_num": 0,
      "type": "TEXT_PARAGRAPH|HEADING|FIGURE|TABLE",
      "sub_type": "null|string",
      "text": "content",
      "confidence": 0.95,
      "bounding_box": {"top": 0.1, "left": 0.05, "width": 0.9, "height": 0.1},
      "absolute_bounding_box": {"x1": 85, "y1": 220, "x2": 1615, "y2": 440}
    }
  ],
  "text_words": [
    {
      "page_num": 0,
      "text": "word",
      "bounding_box": {"x1": 100, "y1": 225, "x2": 180, "y2": 250}
    }
  ]
}
```

### get_review_{task}_page{N}.json.gz (decompressed)
```json
{
  "page": 1,
  "items": [
    {
      "id": "statement-uuid",
      "text": "Statement text",
      "page": 1,
      "bounding_box": {"x1": 0.1, "y1": 0.2, "x2": 0.9, "y2": 0.3},
      "1D_SimilarStatements": [{"SimilarStatements": [{"match_type": "exact"}]}],
      "1C_Result": "PASS|FAIL",
      "1B_CFLValidation": "compliant|non-compliant",
      "TruthfulNotMisleadingResult": "PASS|FAIL",
      "MCIValidationResult": "PASS|FAIL",
      "presigned_url": "string|null"
    }
  ],
  "per_page_summary": {
    "1": {"total_items": 5, "pass_count": 3, "review_required_count": 2}
  }
}
```

### get_static_doc_data_v2.json.gz (decompressed)
```json
{
  "document_id": "uuid",
  "page_count": 12,
  "category_summary": {"MATERIAL": 8, "NON_MATERIAL": 15},
  "per_page_counts": {"0": {"total_items": 5, "material": 2, "non_material": 3}},
  "metadata": {"created_at": "ISO 8601", "version": "v2"}
}
```

### tactic_check/result.json
```json
{
  "job_id": "uuid",
  "check_results": {
    "isi": [
      {
        "page_num": 0,
        "element_id": "uuid",
        "check_id": "uuid",
        "status": "pass|fail|error|skipped",
        "display_text": "ISI section present",
        "reasoning": "Found ISI block at page 5",
        "is_compliant": true,
        "confidence": 0.92,
        "details": {}
      }
    ]
  },
  "annotation": {"diff": null, "annotations": [], "summary": ""}
}
```

### diagnostics/page_{NNNN}_diagnostics.json
```json
{
  "job_id": "uuid",
  "page_num": 0,
  "image_dims": "1700x2200",
  "image_pixels": 3740000,
  "total_slices": 4,
  "batch_bda_calls": 1,
  "total_elements": 23,
  "element_types": {"TEXT": 18, "FIGURE": 3, "TABLE": 2},
  "slices": [
    {"slice_id": "uuid", "orig_width": 1700, "orig_height": 550, "sent_width": 1700, "sent_height": 550, "x_offset": 0, "y_offset": 0}
  ],
  "bda_config": {"dpi": 200, "max_dim": 4096, "max_ratio": 4.0, "jpeg_quality": 95}
}
```

### diagnostics/page_{NNNN}_trace.json
```json
{
  "job_id": "uuid",
  "page_num": 0,
  "total_elapsed_s": 12.5,
  "total_steps": 14,
  "steps": [
    {"step": "INIT", "elapsed_s": 0.01},
    {"step": "DOWNLOAD_IMAGE", "elapsed_s": 0.8},
    {"step": "BDA_CONFIG", "elapsed_s": 0.01},
    {"step": "SLICE_IMAGES", "elapsed_s": 0.3},
    {"step": "BDA_COMPLETE", "elapsed_s": 8.2},
    {"step": "LLM_ENRICHMENT", "elapsed_s": 2.1},
    {"step": "SAVE_RESULT", "elapsed_s": 0.5}
  ]
}
```

### metadata.json (landing zone folders)
```json
{
  "tactic_id": "uuid",
  "uploaded_at": "ISO 8601",
  "file_name": "approval_doc.pdf",
  "file_size": 2048576,
  "page_count": 8
}
```

---

## V1 Backend API Architecture (rco-base)

### Architecture Overview

The V1 system has THREE layers the frontend talks through:

```
Frontend (Next.js) → BFF (Next.js API routes /api/*) → Backend Lambdas (54 services)
                                                         ↓
                                                    Shared Layer (models, DB clients, config)
                                                         ↓
                                                    PostgreSQL + DynamoDB + S3
```

**Critical nuance**: The frontend does NOT call backend Lambdas directly. It calls local Next.js API routes (`/api/get_review`, `/api/get_tactic_status`, etc.) which act as an authenticated proxy (BFF). The BFF adds JWT injection, S3 presigned URL handling, gzip decompression, and org access control.

### Backend Transform Services (54 Lambdas)

| Category | Services | Purpose |
|----------|----------|---------|
| **Config APIs** | `rco_apis` (12 endpoints) | Multi-tenant config: orgs, brands, indications, RCO resolution, checks, bootstrap |
| **Review/Results** | `get_review`, `get_email_list`, `get_email_detail`, `get_email_status`, `get_static_doc_data` | Paginated results with presigned S3 URLs |
| **Processing** | `anatomy_of_tactic_step0/page_processor/extraction/merge`, `anatomy_of_materiality_classification`, `anatomy_of_results_consolidation` | 6-stage AOT pipeline |
| **Checks** | `statement_check`, `statement_check_api`, `statement_check_agent`, `tactic_check` | Compliance validation (CFL, MCI, TNM, Reference, Similarity) |
| **Jobs** | `job_queue`, `job_runner`, `run_job`, `rerun_job`, `jobs` | Job lifecycle + Step Functions |
| **Files** | `upload_file`, `delete_file`, `assets` | File CRUD + S3 management |
| **Comments** | `comments`, `get_comments`, `post_comments` | Comment CRUD |
| **Veeva** | `veeva_basic_auth`, `veeva_clientid`, `veeva_connectivity`, `veeva_vault`, `veeva_webhook` | Veeva integration |
| **Analytics** | `calculate_pass_review_per_doc`, `calculate_reprocessing_share`, `calculate_retry_frequency`, `forensic_*` | Metrics and evaluation |
| **Realtime** | `prepare_realtime` (api + worker) | Veeva/Workfront integrations |

### BFF Layer (36 Next.js API Routes)

**Auth pattern** — all backend calls use `authFetch()`:
```typescript
// Injects JWT from session cookie, handles account-blocked errors
const response = await authFetch(backendUrl, { method, headers, body });
```

**Org access control** — routes validate `session.user.organizationIds`:
```typescript
const isGlobalAdmin = userRole === 'admin' && authorizedOrgIds.length === 0;
if (!isGlobalAdmin && orgId && !authorizedOrgIds.includes(orgId)) {
  return { detail: "ORG_ACCESS_DENIED" };
}
```

**Key BFF transformations (not just proxy)**:
- `get_review` → Returns presigned URL (avoids 6MB Amplify limit) or fetches+decompresses gzipped S3 JSON
- `get_validation_results` → Fetches `dimensions.json` from S3, applies bounding box scaling
- `get_enabled_checks` → Returns `{effective_checks: {}}` fallback on ANY error (graceful degradation)
- `get_image` → URL proxy with S3 domain allowlist validation
- `bootstrap` → Resolves org/region slugs to UUIDs + branding

### V1 API Input Schemas (What Frontend Sends)

#### rco_apis Input Parameters

| Endpoint | Method | Input | Required |
|----------|--------|-------|----------|
| `/api/v1/get_brands` | GET | `?org_id=uuid&region_id=uuid` | org_id, region_id |
| `/api/v1/get_indications` | GET | `?brand_id=uuid&region_id=uuid` | brand_id |
| `/api/v1/get_rco_master_id` | GET | `?org_id=uuid&region_id=uuid&brand_id=uuid&indication_id=uuid` | all four |
| `/api/v1/get_rco_master_ids` | GET | `?org_id=uuid&region_id=uuid` | org_id, region_id |
| `/api/v1/get_brand_indication` | POST | `{"rco_master_ids": ["uuid", ...]}` | rco_master_ids |
| `/api/v1/get_enabled_checks` | GET | `?rco_master_id=uuid` | rco_master_id |
| `/api/v1/welcome-image` | GET | `?org_id=uuid&region_id=uuid` | org_id, region_id |
| `/api/v1/tenants/{org_slug}/{region_slug}/bootstrap` | GET | Path params | org_slug, region_slug |
| `/api/v1/get_details_admin_portal` | GET | `?organization_id=uuid&region_id=uuid` | organization_id |
| `/api/v1/update-document-status` | POST | `DocumentStatusUpdate` body | rco_master_id, document_type, processing_status |
| `/api/v1/document-status/{rco_master_id}/{document_type}` | GET | Path + optional query params | rco_master_id, document_type |
| `/api/v1/jedai-profile` | GET | `?email=string` + `X-Internal-Key` header | email |

#### DocumentStatusUpdate (POST body)
```python
{
    "rco_master_id": "uuid",
    "document_type": "REFERENCE|AFD|GOLDEN_DOC",
    "document_subtype": "string|null",        # optional
    "audience": "string|null",                 # optional
    "document_variant": "string|null",         # optional
    "processing_status": "PENDING|QUEUED|PROCESSING|COMPLETED|COMPLETED_WITH_ERRORS|FAILED",
    "error_message": "string|null",            # optional
    "original_file_name": "string|null",       # optional
    "file_path": "string|null"                 # optional
}
```

#### get_review Input
```
GET /get_review?id={runid}&page={page_num}&task={claim|tactic}
```
- `id` (required): Job/run UUID
- `page` (required): 1-indexed page number
- `task` (optional): "claim" (default) or "tactic"
- `rco_master_id` resolved internally from UploadedAssetTable

#### get_email_list Input
```
GET /?page={n}&limit={n}&status={status}&next_page_token={token}
```
- `page`: 1-indexed (default 1)
- `limit`: 1-25 (default 10)
- `status`: optional filter
- `next_page_token`: cursor for pagination

#### get_tactic_status Input (via BFF)
```
GET /api/get_tactic_status?page=1&limit=10&org_id=uuid&region_id=uuid&search=text&brand=name&indication=name&status=completed
```
- Pagination: `page` (clamped ≥1), `limit` (clamped 1-200)
- Filters: `org_id`, `region_id`, `search`, `brand`, `indication`, `status`, `source`
- BFF validates org access before proxying

#### upload_file Input (RCO flow)
```json
{
    "organization_id": "uuid",
    "region_id": "uuid",
    "brand_id": "uuid",
    "indication_id": "uuid"
    // ... file data (multipart or base64)
}
```
BFF routing: if all 4 IDs present → POST `/api/upload_file` (RCO path), else → POST `/upload_file` (legacy)

#### statement_check_api Worker Input
```python
{
    "job_id": "string",
    "pipeline": "statement_check",
    "processing_type": "string",
    "request_payload": {"statements": [...], "file_key": "...", "rco_master_id": "..."},
    "idempotency_key": "string|null"
}
```

#### run_evaluation Input (Forensic)
```json
{
    "job_ids": ["uuid", ...],       // Array of job IDs
    "job_id": "uuid",               // Legacy: single job ID (either/or)
    "enabled_modules": ["statement", "reference", "similarity", ...]  // optional
}
```

### V1 API Output Schemas (What Frontend Receives)

#### rco_apis Response Models (Exact Pydantic)

```python
# Brands
class BrandItem(BaseModel):
    id: str
    name: str

class BrandsResponse(BaseModel):
    brands: list[BrandItem]
    total: int
    org_id: str
    region_id: str
    organization_name: str | None = None

# Indications
class IndicationItem(BaseModel):
    id: str
    indication_text: str  # NOTE: V1 uses "indication_text", NOT "name"

class IndicationsResponse(BaseModel):
    indications: list[IndicationItem]
    total: int
    brand_id: str
    region_id: str | None = None

# RCO Master
class RcoMasterResponse(BaseModel):
    rco_master_id: str | None
    org_id: str
    region_id: str
    brand_id: str
    indication_id: str
    found: bool
    message: str

class RcoMasterIdsResponse(BaseModel):
    rco_master_ids: list[str]
    org_id: str
    region_id: str
    total: int
    message: str

class RcoMasterBrandIndicationItem(BaseModel):
    rco_master_id: str
    brand_name: str | None
    indication_name: str | None

class RcoMasterBrandIndicationResponse(BaseModel):
    items: list[RcoMasterBrandIndicationItem]
    total: int
    message: str

# Bootstrap
class OrgInfo(BaseModel):
    id: str
    org_slug: str
    name: str

class RegionInfo(BaseModel):
    id: str
    region_slug: str
    name: str
    language: str

class TenantInfo(BaseModel):
    org: OrgInfo
    region: RegionInfo

class BrandingInfo(BaseModel):
    logo_url: str | None = None
    welcome_img_url: str | None = None
    ttl_seconds: int

class BootstrapResponse(BaseModel):
    tenant: TenantInfo
    branding: BrandingInfo

# Org/Region Info (admin portal)
class OrganizationInfo(BaseModel):
    id: str
    name: str
    base_path: str | None = None
    status: str | None = None
    description: str | None = None
    industry: str | None = None
    logo_url: str | None = None
    logo_filename: str | None = None
    welcome_screen_image_url: str | None = None
    welcome_screen_image_filename: str | None = None
    created_by: str | None = None
    created_at: str | None = None
    updated_at: str | None = None

class RegionInfoFull(BaseModel):
    id: str
    region: str | None = None
    language: str | None = None
    address: str | None = None
    regulatory_body: str | None = None
    is_active: bool = True
    created_by: str | None = None
    created_at: str | None = None
    updated_at: str | None = None

class OrgRegionInfoResponse(BaseModel):
    organization: OrganizationInfo | None = None
    region: RegionInfoFull | None = None
    message: str

# Welcome Image
class WelcomeImageResponse(BaseModel):
    logo_url: str
    img_url: str
    ttl_seconds: int
```

#### get_review Response (Lambda → BFF → Frontend)

**Lambda returns:**
```json
{
    "statusCode": 200,
    "body": {
        "presignedUrl": "https://bucket.s3.../get_review_claim_page1.json.gz?...",
        "id": "job-uuid",
        "page": 1,
        "total_pages": 12,
        "golden_data": {
            "ISI": "presigned-url",
            "GSS": "presigned-url",
            "Indication": "presigned-url",
            "ShortRedirect": "text string",
            "LongRedirect": "text string",
            "DosageFormsAndStrengths": "text string",
            "IndicationStatement": "text string",
            "LimitationsOfUse": "text string"
        }
    }
}
```

**BFF transforms to:**
```json
{
    "presignedUrl": "https://...",
    "meta": {"via": "presigned", "page": 1}
}
```

**Frontend fetches presigned URL and gets (claim task):**
```python
class StatementDataModel(BaseModel):
    id: str                              # job UUID
    LastReviewed: str                     # ISO datetime
    FileName: str                        # original filename
    PageCount: int | None = 1
    LabelSubstantiationStatus: str       # overall status
    CategorySummary: dict | None = None  # {"MATERIAL": 8, "NON_MATERIAL": 15}
    Statements: list[StatementItem]      # per-page filtered
    References: list[ReferenceItem]      # per-page filtered
    StandardSafetyElements: list         # ISI/GSS/Indication checks
    Visual_Elements: list[dict] | None   # visual similarity data
    TCGItems: list[StatementItem] | None # TCG (visual element) items
```

**StatementItem (exact V1 schema):**
```python
class StatementItem(BaseModel):
    id: str                                               # statement UUID
    Statement: str                                        # claim text
    Superscript: list[int] | dict                        # footnote refs
    TaxonomyType: str                                    # category
    BoundingBox: BoundingBox | dict                      # {x, y, width, height}
    SecondaryBoundingBox: BoundingBox | dict | None
    BoundingBoxOrder: int = 1
    Page: int | None = 1                                  # 1-indexed
    statement_check_result_id: str
    line_bbox: Any | None = None                          # per-line bounding boxes
    Footnotes: str | list[str] | None = None

    # Check results (aliased field names — frontend uses these keys):
    "1B_CFLValidation": list[CFLvalidationItem] | None    # CFL check
    "1C_Result": ReferenceCheckOutput | None              # Reference/CRS check
    "1D_SimilarStatements": list | None                   # Similarity
    "TruthfulNotMisleadingResult": TruthfulNotMisleadingResult | None  # TNM
    "MCIValidationResult": list[dict] | None              # MCI check
```

**CFLvalidationItem:**
```python
{
    "Statement": "claim text",
    "Superscript": [1, 2] | {},
    "Guideline": "FDA guidance reference",
    "DisplayText": "rendered display text",
    "IsCompliant": "Yes|No|N/A",
    "Reasoning": "LLM reasoning",
    "Chunks": [{"RefFileName": "...", "PageNumber": N, "URL": "presigned"}],
    "CitedReferences": [{"CitedTextRefName": "...", "CitedTextPages": [...], "URL": "presigned"}],
    "HelperText": "user-facing explanation",
    "AllRetrievedChunks": ["chunk text", ...]
}
```

**ReferenceCheckOutput:**
```python
{
    "Statement": "claim text",
    "Superscript": {},
    "CitedReferences": [...],
    "CRSResult": {
        "Summary": "string",
        "IsStatementSupported": "Yes|No|Partially",
        "IsCitedReference": "Yes|No",
        "CitedQuestion": "string|null",
        "IsApprovedReference": "string|null",
        "ApprovedQuestion": "string|null",
        "CitedSource": "string|null",
        "HelperText": "string|null"
    },
    "AllRetrievedChunks": [...]
}
```

**TruthfulNotMisleadingResult:**
```python
{
    "TimeSensitiveClaimCheck": {
        "DisplayText": "string",
        "Statement": "claim text",
        "IsApplicable": true|false,
        "ApplicabilityReasoning": "string",
        "LaunchDate": "dd-mm-yyyy|N/A",
        "CurrentDate": "dd-mm-yyyy|N/A",
        "Result": "PASS|FAIL|N/A",
        "ResultReasoning": "string"
    },
    "AdverseEventRatesCheck": {
        "DisplayText": "string",
        "Statement": "claim text",
        "IsApplicable": true|false,
        "ApplicabilityReasoning": "string",
        "Result": "PASS|FAIL|N/A",
        "ResultReasoning": "string",
        "Chunks": ["chunk text", ...]
    },
    "UnsupportedSuperiorityClaimCheck": {
        "DisplayText": "string",
        "Statement": "claim text",
        "ComparisonType": "string",
        "IsApplicable": true|false,
        "ApplicabilityReasoning": "string",
        "ReferenceClassificationType": ["string"] | null,
        "Result": "PASS|FAIL|NEEDS REVIEW|N/A",
        "ResultReasoning": "string"
    },
    "HelperText": "string"
}
```

**ReferenceItem:**
```python
{
    "ReferenceText": "citation text",
    "Footnote": 1,                      # integer
    "ReferenceFilename": "doc.pdf",
    "BoundingBox": {"x": 0, "y": 0, "width": 100, "height": 20},
    "Page": 1
}
```

#### get_review Response (tactic task)

**TacticResult (exact V1 schema):**
```python
class TacticResult(BaseModel):
    id: str
    job_id: str
    FileName: str
    iRepNPP: str                                          # identifier
    Lockup: list[LockupCheck]
    ProductNameCheck: list[BaseTacticCheck]
    StandardSafetyElements: list[BaseTacticCheck] | None
    BrandCentral: list[BaseTacticCheck]
    SpellingAndGrammar: list[SpellingAndGrammarCheck] = []
    ForbiddenPhrases: list[ForbiddenPhraseTacticCheck] = []
    EnhancedReferenceResult: list | None = None
    # Count fields for summary display:
    BrandTotalCount: int | None = None
    BrandNonCompliantCount: int | None = None
    SpellingErrorCount: int | None = None
    GrammarErrorCount: int | None = None
    ForbiddenPhraseCount: int | None = None
    MasterDocumentMatchCount: int | None = None
    LockupCount: int | None = None
    ProductNameChecksCount: int | None = None
    StructureCompletenessCount: int | None = None
    ISIMismatchCount: int | None = None
    GSSMismatchCount: int | None = None
    IndicationMismatchCount: int | None = None
    PanIndicationMismatchCount: int | None = None
    RedirectMismatchCount: int | None = None
    EnabledChecksSnapshot: dict[str, bool] | None = None

class LockupCheck(BaseModel):
    Element: str
    HelperText: str
    IsFound: bool
    Reasoning: str
    SearchText: str
    Page: list[int] | None = []
    BoundingBox: list[str] | None = []
    TextAnalysisReasoning: str | None = ""

class BaseTacticCheck(BaseModel):
    Compliance: str                      # "Compliant"|"Non-Compliant"
    DisplayText: str
    Guideline: str
    HelperText: str
    Reasoning: str

class SpellingAndGrammarCheck(BaseModel):
    LineWithMistake: str
    Mistake: str
    SuggestedCorrections: list[str]
    Reasoning: str
    TypeOfError: str                     # "Spelling"|"Grammar"
    Page: int | None = None
    BoundingBox: str | None = None
    Document: str | None = None
    line_boxes: list[str] | None = None

class ForbiddenPhraseTacticCheck(BaseModel):
    LineWithViolation: str
    ForbiddenPhrase: str
    MatchedText: str
    Context: str
    DetectionMethod: str                 # "exact_match"|"llm_semantic"
    Reasoning: str
    Page: int | None = None
    BoundingBox: str | None = None
    Document: str | None = None
    StartIndex: int | None = None
    EndIndex: int | None = None
```

#### get_email_list Response
```json
{
    "results": [
        {
            "id": "uuid",
            "filename": "tactic.pdf",
            "status": "completed|processing|failed",
            "last_reviewed": "ISO 8601",
            "tactic_type": "marketing_email|hcp_brochure|...",
            "tactic_audience": "hcp|consumer",
            "source_system": "veeva|workfront|upload",
            "thumbnail_url": "presigned S3 URL"
        }
    ],
    "pagination": {
        "page": 1,
        "limit": 10,
        "total": 42,
        "has_more": true,
        "next_page_token": "cursor-string"
    }
}
```

#### get_email_detail Response
```json
{
    "data": {
        "id": "uuid",
        "status": "completed",
        "statement_error_log": "string|null",
        "tactic_error_log": "string|null",
        "pages": [
            {
                "page_number": 1,
                "page_image_url": "presigned PNG URL",
                "page_display_url": "presigned WebP URL",
                "thumbnail_url": "presigned thumbnail URL",
                "page_faced_error": false
            }
        ]
    },
    "meta": {"version": "v1"}
}
```

### V1 PostgreSQL Schema (Exact — from rco-base)

```sql
-- These are the tables that V1 models map to:

organizations (
    id UUID PRIMARY KEY,
    name VARCHAR NOT NULL,
    org_slug VARCHAR UNIQUE,
    base_path VARCHAR,
    status VARCHAR DEFAULT 'active',
    description TEXT,
    industry VARCHAR,
    logo_url VARCHAR,
    logo_filename VARCHAR,
    welcome_screen_image_url VARCHAR,
    welcome_screen_image_filename VARCHAR,
    regions JSONB,  -- [{id: uuid, is_active: bool}]
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

geographies (
    id UUID PRIMARY KEY,
    region VARCHAR,
    language VARCHAR,
    address VARCHAR,
    regulatory_body VARCHAR,
    is_active BOOLEAN DEFAULT TRUE,
    region_slug VARCHAR UNIQUE,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

brands (
    id UUID PRIMARY KEY,
    organization_id UUID REFERENCES organizations(id),
    name VARCHAR NOT NULL,
    generic_names VARCHAR,
    description TEXT,
    alternative_names JSONB DEFAULT '{}',
    golden_name_check JSONB DEFAULT '{}',
    regulatory_classification VARCHAR,
    black_box_warning VARCHAR,
    is_active BOOLEAN DEFAULT TRUE,
    brand_type VARCHAR,
    copyright VARCHAR,
    correspondence_address VARCHAR,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

indications (
    id UUID PRIMARY KEY,
    name VARCHAR NOT NULL,          -- V1 API returns as "indication_text"
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    launch_date DATE,
    launch_date_max_months_allowed INTEGER,
    associated_references TEXT,
    template_checks_csv TEXT,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

rco_master_table (
    id UUID PRIMARY KEY,
    organization_id UUID REFERENCES organizations(id),
    geography_id UUID REFERENCES geographies(id),
    brand_id UUID REFERENCES brands(id),
    indication_id UUID REFERENCES indications(id),
    llm_config_id UUID,
    vectordb_config_id UUID,
    checks_id UUID,
    version INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT TRUE,
    enabled_features JSONB DEFAULT '{}',
    description TEXT,
    veeva_config JSONB,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

roles (
    id UUID PRIMARY KEY,
    name VARCHAR NOT NULL,
    description TEXT,
    system VARCHAR,                  -- 'jedai' | other
    is_active BOOLEAN DEFAULT TRUE,
    created_by VARCHAR,
    updated_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

users (
    id UUID PRIMARY KEY,
    email VARCHAR UNIQUE NOT NULL,
    password VARCHAR,
    name VARCHAR,
    role VARCHAR,                    -- role name (denormalized)
    status VARCHAR DEFAULT 'Active', -- Active|Deactivated
    business_function VARCHAR,
    metadata JSONB,
    jedai_role VARCHAR,
    function VARCHAR,
    review_team VARCHAR,
    last_jedai_login_at TIMESTAMP,
    deleted_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

user_organizations (
    user_id UUID REFERENCES users(id),
    org_id UUID REFERENCES organizations(id),
    deleted_at TIMESTAMP,
    PRIMARY KEY (user_id, org_id)
)

rules (
    id UUID PRIMARY KEY,
    rco_master_id UUID REFERENCES rco_master_table(id),
    brand_name VARCHAR,
    indication_name VARCHAR,
    tactic_type VARCHAR,
    audience VARCHAR,
    rule_name VARCHAR,              -- frontend display key
    rule_value VARCHAR,
    rule_description TEXT,
    description TEXT,
    check_id VARCHAR,
    is_active BOOLEAN DEFAULT TRUE,
    config JSONB DEFAULT '{}',
    created_by VARCHAR,
    updated_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

llm_configs (
    id UUID PRIMARY KEY,
    model_type VARCHAR,
    model_name VARCHAR,
    config JSONB,
    config_name VARCHAR,
    model_provider VARCHAR,
    api_key_ref VARCHAR,
    parameters VARCHAR,
    is_active BOOLEAN DEFAULT TRUE,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

system_configs (
    id UUID PRIMARY KEY,
    config_type VARCHAR,
    config_name VARCHAR,
    description TEXT,
    config JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    is_default BOOLEAN DEFAULT FALSE,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

vectordb_configs (
    id UUID PRIMARY KEY,
    type VARCHAR,                    -- 'opensearch' (V2 renames to "provider")
    name VARCHAR,
    claim_index_name VARCHAR,
    reference_index_name VARCHAR,
    tcg_index_name VARCHAR,
    filename_index_name VARCHAR,
    config JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

prompts (
    id UUID PRIMARY KEY,
    rco_master_id UUID REFERENCES rco_master_table(id),
    name VARCHAR,
    description TEXT,
    status VARCHAR DEFAULT 'active',
    current_version_id UUID,
    is_active BOOLEAN DEFAULT TRUE,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

prompt_versions (
    id UUID PRIMARY KEY,
    prompt_id UUID REFERENCES prompts(id),
    version INTEGER,
    content TEXT,
    version_metadata JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    llm_config_id UUID,
    created_by VARCHAR,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
)

checks (
    id UUID PRIMARY KEY,
    check_type VARCHAR,             -- 'default' | 'rco_override'
    enabled_checks JSONB            -- {check_id: bool, ...}
)

documents (
    id UUID PRIMARY KEY,
    rco_master_id UUID,
    document_type VARCHAR,          -- REFERENCE|AFD|GOLDEN_DOC
    document_name VARCHAR,
    document_subtype VARCHAR,
    audience VARCHAR,
    document_variant VARCHAR,
    file_path VARCHAR,
    processing_status VARCHAR,      -- PENDING|QUEUED|PROCESSING|COMPLETED|COMPLETED_WITH_ERRORS|FAILED
    original_file_name VARCHAR,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP,
    deleted_at TIMESTAMP
)
```

### V1 DynamoDB Item Shapes (Existing Tables)

These are the ACTUAL DynamoDB item shapes stored in V1 tables (verified from `abbvie-dev-*` scans):

```python
# comments table (PK: id HASH, no SK)
{
    "id": "uuid",
    "comment": "text content",
    "comment_type": "JOB|STATEMENT",
    "user_id": "email@example.com",
    "job_id": "uuid",
    "statement_id": "uuid|null",
    "timestamp": "ISO 8601 string",
    "metadata": {}
}

# statement-results table (PK: id HASH, no SK)
# Contains the FULL StatementDataModel per job
{
    "id": "uuid",                        # job/run ID
    "FileName": "document.pdf",
    "LastReviewed": "ISO 8601",
    "PageCount": 12,
    "LabelSubstantiationStatus": "Compliant|Non-Compliant|Pending Review",
    "CategorySummary": {"MATERIAL": 8, "NON_MATERIAL": 15},
    "Statements": [...StatementItem...],  # FULL nested array
    "References": [...ReferenceItem...],
    "StandardSafetyElements": [...],
    "Visual_Elements": [...],
    "TCGItems": [...]
}

# tactic-results table (PK: id HASH, no SK)
{
    "id": "uuid",
    "job_id": "uuid",
    "FileName": "tactic.pdf",
    "iRepNPP": "string",
    "Lockup": [...LockupCheck...],
    "ProductNameCheck": [...BaseTacticCheck...],
    "StandardSafetyElements": [...BaseTacticCheck...],
    "BrandCentral": [...BaseTacticCheck...],
    "SpellingAndGrammar": [...SpellingAndGrammarCheck...],
    "ForbiddenPhrases": [...ForbiddenPhraseTacticCheck...],
    "S3ResultPath": "s3://bucket/path",   # for large results
    "S3BucketName": "bucket-name",
    "EnabledChecksSnapshot": {"check_id": true, ...},
    // ... count fields
}

# job-queue table (PK: job_id HASH, no SK)
{
    "job_id": "uuid",
    "created_at": "ISO 8601",
    "filename": "document.pdf",
    "group_id": "uuid",
    "job_payload": {...},                 # AnatomyOfTacticRequest
    "pipeline": "run_job|reference_ingestion|afd_tactic_ingestion|statement_check|golden_data",
    "started_at": "ISO 8601|null",
    "state_machine_arn": "arn:...",
    "execution_arn": "arn:...|null",
    "status": "queued|in_progress|completed|failed",
    "status_history": [...],
    "updated_at": "ISO 8601"
}

# uploaded-asset-table (PK: id HASH, no SK)
{
    "id": "uuid",
    "tacticPath": "uploads/{file_id}.pdf|{rco_master_id}/uploads/{file_id}.pdf",
    "bucketName": "bucket-name",
    "rco_master_id": "uuid|null",
    "AssetStatus": "Available|Processing|Completed|deleted",
    "tactic_type": "marketing_email|hcp_brochure|...",
    "tactic_audience": "hcp|consumer",
    "tactic_check_sub_type": "string|null",
    "source_system": "veeva|workfront|upload"
}

# reference-documents table (PK: id HASH, SK: version_id RANGE)
{
    "id": "uuid",
    "version_id": "uuid",
    "veeva_id": "string",
    "document_name": "string",
    "filename": "string",
    "document_type": "REFERENCE",
    "subtype": "string|null",
    "is_label": true|false,
    "is_expired": true|false,
    "status": "active|inactive",
    "major_version": 1,
    "minor_version": 0,
    "version_creation_date": "ISO 8601",
    "country_id": "string",
    "country_name": "string",
    "product_id": "string",
    "product_name": "string",
    "s3_bucket_landing": "bucket",
    "s3_bucket_resources": "bucket",
    "s3_file_key_landing": "path/to/file.pdf",
    "s3_file_key_resources": "path/to/file.pdf",
    "s3_metadata_key_landing": "path/metadata.json",
    "s3_metadata_key_resources": "path/metadata.json",
    "vector_db_indexed": true|false,
    "vector_db_index_name": "reference-brand-indication-geo",
    "vector_db_chunk_count": 42,
    "ingestion_status": "completed|processing|failed|pending",
    "ingestion_stage": "string",
    "ingestion_error_message": "string|null",
    "ingestion_error_type": "string|null",
    "rco_master_id": "uuid",
    "source": "veeva|manual",
    "veeva_metadata": {}
}

# afd-documents table (PK: id HASH, SK: version_id RANGE)
# Same as reference-documents but document_type=AFD, no is_label field
# Additional: ai_eligible, audience, review_team
```

### Key Field Name Differences (V1 API vs V2 Canonical)

| Entity | V1 API Field | V2 Canonical Field | Notes |
|--------|-------------|-------------------|-------|
| indication | `indication_text` | `name` | V1 `get_indications` returns `indication_text` |
| brand | `id`, `name` only | full BrandItem | V1 `get_brands` returns minimal {id, name} |
| vectordb_config | `type` | `provider` | V1 PG column is `type` |
| rule | `rule_name` | `name` | Frontend reads `rule_name` |
| comment | `comment`, `timestamp` | `text`, `created_at` | Field renames + type change |
| user | `email`, `role`, `status` | typed fields | V1 has denormalized role string |
| asset | `tacticPath`, `bucketName` | computed from `@file_item` | V1 stores path, V2 computes |
| asset | `AssetStatus` (PascalCase) | `status` (lowercase) | Casing difference |

### Implications for V1 Models

1. **V1 API response schemas ARE the V1 model shapes** — the `backward()` adapter must produce exactly these field names/types for the frontend to work.

2. **`indication_text` vs `name`**: The `get_indications` endpoint returns `{id, indication_text}`. The V2 model uses `name`. The backward adapter OR handler must map `name` → `indication_text` for this specific API.

3. **Minimal vs full**: Some V1 APIs return minimal projections (`get_brands` returns only `{id, name}`). The V2 handler should project down from the full model, not store separate minimal models.

4. **Nested result schemas** (StatementDataModel, TacticResult): These are NOT part of the 13 V1 entity models being created in this plan. They are runtime pipeline outputs already modeled in V2 via `statement_result` and `tactic_result` services. However, per Design Decision #7, V2 must dynamically assemble these V1 response shapes from V2 canonical items at request time (eliminating S3 caching). The exact field names and structures documented here define the **response assembler contract** — the V2 `get_review` handler must produce output matching these schemas exactly.

5. **DocumentStatusUpdate**: This is an INPUT schema (write endpoint). V2 needs an equivalent endpoint that accepts this shape — either directly or via adapter.

6. **Response assembler scope (future work, not this plan)**: Building the dynamic `get_review` response assembler is a separate effort from creating the 13 V1 entity models. This plan creates the entity-level V1 models and adapters. The response assembler depends on these models being in place (especially `StatementResultService` and `TacticResultService` having per-page query support) but is its own implementation phase.

---

## File Storage Path Differences (V1 → V2)

### Overview

V1 (rco-base) uses `S3PathBuilder` with legacy fallback paths. V2 uses `@file_item()` decorators that compute paths from model fields at runtime. Key structural differences:

| Aspect | V1 (rco-base) | V2 (di-testing) |
|--------|---------------|-----------------|
| Path construction | `S3PathBuilder` utility class | `@file_item(path=template)` decorator |
| Buckets | `{PREFIX}-resources`, `{PREFIX}-landing-zone` | Two named stores: `resources`, `landing_zone` |
| Page numbering | 4-digit zero-padded: `0001.png` | 4-digit directory: `pages/0001/image.png` (aligning to match V1) |
| Processed data | Type-specific folders: `processed_data_afd/`, `processed_data_golden/`, `reference_processed_data/` | Unified: `processed_data/{job_id}/` for all types |
| Golden data | `tactic_check_files/golden_data/{type}/{audience}/[{variant}]/` | `golden_files/{type}/{audience}/{lq_non_lq}/` |
| AFD tactics | `afd_tactics/{veeva_id}/{version}/{filename}` | `afd_tactics/{file_id}/{version_id}/{name}.pdf` |
| References | `reference_files/{veeva_id}/{version}/{filename}` | `reference_files/{file_id}/{version_id}/{name}.pdf` |
| Uploads | `uploads/{file_id}.pdf` | `uploads/` (generic directory) |
| Tactic file | Stored as `tacticPath` field value (arbitrary) | Computed: `draft_tactics/{tactic_id}/{version}/tactic.pdf` |
| Page images | `page_images/{page_num:04d}.png` (flat) | `pages/{page_number}/image.png` (directory per page) |
| Thumbnails | `page_images_thumbnails/{page_num:04d}.png` | `pages/{page_number}/thumbnail.png` |
| Annotated | `page_images_annotated/{page_num:04d}.png` | `pages/{page_number}/annotated.png` |

### V1 Path Patterns (from `S3PathBuilder`)

```
# Source documents (in landing zone bucket)
{rco_master_id}/afd_tactics/{veeva_id}/{version}/{filename}
{rco_master_id}/reference_files/{veeva_id}/{version}/{filename}
{rco_master_id}/uploads/{file_id}.pdf

# Legacy (no rco_master_id prefix — still supported via fallback)
afd_tactics/{filename}
reference_files/{filename}
uploads/{file_id}.pdf

# Processed output (in resources bucket)
{rco_master_id}/processed_data/{job_id}/page_images/{page_num:04d}.png
{rco_master_id}/processed_data/{job_id}/page_images_thumbnails/{page_num:04d}.png
{rco_master_id}/processed_data/{job_id}/page_images_annotated/{page_num:04d}.png
{rco_master_id}/processed_data/{job_id}/dimensions.json
{rco_master_id}/processed_data/{job_id}/aot_output.xlsx
{rco_master_id}/processed_data/{job_id}/page_results/page_{page_num:04d}.json
{rco_master_id}/processed_data/{job_id}/bda_combined_result_json/bda_combined_result.json
{rco_master_id}/processed_data/{job_id}/get_review_{task}_page{page}.json.gz

# Golden data (in resources bucket)
{rco_master_id}/tactic_check_files/golden_data/{type}/{audience}/[{variant}]/golden_doc.pdf
{rco_master_id}/tactic_check_files/golden_data/{type}/{audience}/[{variant}]/bda_output.xlsx
{rco_master_id}/tactic_check_files/golden_data/{type}/{audience}/[{variant}]/page_images/image-{N}.png
```

### V2 Path Patterns (from `@file_item` decorators)

```
# Source documents (store=landing_zone)
{rco_master_id}/afd_tactics/{file_id}/{version_id}/{name}.pdf
{rco_master_id}/golden_files/{golden_file_type}/{audience_type}/{lq_non_lq}/{name}.pdf

# Tactic uploads (store=landing_zone)
{rco_master_id}/draft_tactics/{tactic_id}/{version}/tactic.pdf

# References (store=resources)
{rco_master_id}/reference_files/{file_id}/{version_id}/{name}.pdf

# Page images (store=resources) — directory-per-page, 4-digit zero-padded
{parent_base_path}/pages/{page_number:04d}/image.png
{parent_base_path}/pages/{page_number:04d}/thumbnail.png
{parent_base_path}/pages/{page_number:04d}/annotated.png
# Where parent_base_path = e.g. "{rco_master_id}/draft_tactics/{tactic_id}/{version}"

# Processed data (store=resources) — unified under one folder
{rco_master_id}/processed_data/{job_id}/page_analysis/page_{page_number:04d}.json
{rco_master_id}/processed_data/{job_id}/bda_results/page_{page_num:04d}_bda_results.json
{rco_master_id}/processed_data/{job_id}/bda_combined_result_json/bda_combined_result.json
{rco_master_id}/processed_data/{job_id}/tactic_check/result.json
{rco_master_id}/processed_data/{job_id}/extraction_result.json
{rco_master_id}/processed_data/{job_id}/consolidated_output.json
{rco_master_id}/processed_data/{job_id}/materiality_result.json
{rco_master_id}/processed_data/{job_id}/merged_document.json
{rco_master_id}/processed_data/{job_id}/dimensions.json
{rco_master_id}/processed_data/{job_id}/page_manifest_v1.json
{rco_master_id}/processed_data/{job_id}/aot_output.xlsx
```

### Migration Adapters Needed for File Paths

These adapters convert V1 file path patterns to V2 when migrating existing data:

| V1 Pattern | V2 Pattern | Adapter Logic |
|------------|------------|---------------|
| `uploads/{file_id}.pdf` | `draft_tactics/{tactic_id}/{version}/tactic.pdf` | Map file_id → tactic_id, add version |
| `page_images/{NN:04d}.png` | `pages/{NN:04d}/image.png` | Keep zero-padding, change to directory-per-page |
| `page_images_thumbnails/{NN:04d}.png` | `pages/{NN:04d}/thumbnail.png` | Same transform |
| `tactic_check_files/golden_data/...` | `golden_files/...` | Rename top directory |
| `afd_tactics/{veeva_id}/{ver}/...` | `afd_tactics/{file_id}/{version_id}/...` | Rename identifiers |
| V1 `tacticPath` field (arbitrary) | Computed from model fields | Path no longer stored |
| V1 `bucketName` field | Store selector (`landing_zone` / `resources`) | Field → store routing |

### Impact on V1 Models

The `UploadedAssetV1Item` already captures key V1 file fields:
- `tacticPath: str` — raw S3 key (e.g. `uploads/{file_id}.pdf` or `{rco_master_id}/uploads/{file_id}.pdf`)
- `bucketName: str` — bucket name

For the migration adapter (`forward(V1) → V2`), the adapter needs to:
1. Parse `tacticPath` to extract identifiers (file_id, rco_master_id if prefixed)
2. Construct V2 DraftTacticItem fields so `@file_item` can compute the new path
3. Handle the physical file migration separately (copy S3 objects to new paths)

**Note**: File path conversion is a **data migration concern** separate from the V1 model definitions. The V1 models just capture the legacy field shapes. Actual S3 file moves happen in a migration Lambda/script.

### Source Files

- V1 path builder: `rco-base/backend/transform/shared_layer/python/shared/utils/s3_path_builder.py`
- V2 path templates: `services/resource_files/src/resource_files/_paths.py`
- V2 source documents: `services/resource_files/src/resource_files/_source_documents.py`
- V2 pipeline inputs: `services/resource_files/src/resource_files/_pipeline_inputs.py`
- V2 asset models: `services/asset/src/asset/models.py` (DraftTacticItem)
- V1 asset model: `services/asset/src/asset/models_v1.py` (UploadedAssetV1Item)

---

## Vector Database Differences (V1 → V2)

### Overview

V1 uses per-indication separate OpenSearch indexes (one claim + reference + TCG index per product/brand combination). V2 consolidates to a single OpenSearch Serverless collection with generic index names and tenant isolation via metadata filters.

| Aspect | V1 (rco-base) | V2 (di-testing) |
|--------|---------------|-----------------|
| Index naming | Per-indication: `claim-xeljanz-ra-us` | Generic: `claims`, `references`, `tcg` |
| Tenant isolation | Index-level (separate index per RCO) | Metadata filter: `rco_master_id` on all queries |
| Index config source | Database `vectordb_configs` table + YAML | `@vector_item("claims", ...)` decorators (YAML for endpoint) |
| Filename index | Separate optional: `reference-filenames-{suffix}` | Not implemented (deprecated) |
| TCG index naming | Auto-generated from claim/reference suffix | Static: `"tcg"` |
| Infrastructure | Self-managed OpenSearch clusters | OpenSearch Serverless (AOSS) single collection |
| Query pattern | `Config.get_*_vector_db()` → OpenSearchQuery | VectorSearchRequirement → DataResolver → VectorRepository |

### V1 Index Name Patterns

```
# Per-indication naming (stored in vectordb_configs DB table)
claim_index_name:     "claim-{brand}-{indication}-{geography}" (e.g. "claim-xeljanz-ra-us")
reference_index_name: "reference-{brand}-{indication}-{geography}" (e.g. "reference-xeljanz-ra-us")
tcg_index_name:       "tcg-{suffix}" (auto-generated: claim prefix replaced with "tcg-")
filename_index_name:  "reference-filenames-{suffix}" (per-RCO, optional)

# Resolution order for TCG:
# 1. Explicit in DB → use that
# 2. Derive from claim_index_name: "claim-suffix" → "tcg-suffix"
# 3. Derive from reference_index_name: "reference-suffix" → "tcg-suffix"
# 4. Fallback: "common-historical-visual"
```

### V2 Index Configuration

```python
# All indexes in single AOSS collection — names are fixed
@vector_item("claims", key_field="doc_id")       # claim_vector_db/models.py
@vector_item("references", key_field="doc_id")   # reference_vector_db/models.py
@vector_item("tcg", key_field="doc_id")          # tcg_vector_db/models.py

# Tenant isolation via query filter:
q.add_filter(rco_master_id=self._rco_master_id)  # claim_vector_db/service.py
```

### VectorDBConfigItem Field Mapping (V1 → V2)

| V1 Field (PG/DB) | V2 Field | Notes |
|-------------------|----------|-------|
| `id` | `vectordb_config_id` | Standard rename |
| `type` (e.g. "opensearch") | `provider` | Rename |
| `name` | `name` | 1:1 |
| `claim_index_name` | `claim_index_name` | **DEPRECATED in V2** — kept for reference only |
| `reference_index_name` | `reference_index_name` | **DEPRECATED in V2** |
| `tcg_index_name` | `tcg_index_name` | **DEPRECATED in V2** |
| `filename_index_name` | _(missing from V2)_ | **Needs to be added to V2** |
| `config` (JSONB) | `config: dict[str, object]` | 1:1 |
| `is_active` | `is_active` | 1:1 |
| `created_by` | _(V1-only)_ | Explicit field on V1 BaseModel |

### Impact on V1 Models

The `VectorDBConfigV1Item` needs these V1 fields:
```
id, type, name, claim_index_name, reference_index_name, tcg_index_name,
filename_index_name, config (dict), is_active, created_by
```

Adapter renames:
- `id` → `vectordb_config_id`
- `type` → `provider`
- All other fields pass through 1:1

The V2 model already has `claim_index_name`, `reference_index_name`, `tcg_index_name` (marked deprecated but present). We still need to add `filename_index_name` to V2 for superset completeness.

### Migration Considerations

1. **Index consolidation**: V1 had N indexes per tenant, V2 has 3 fixed indexes. Migration must re-index all per-tenant data into shared indexes with `rco_master_id` metadata field.
2. **TCG auto-generation**: V1's TCG name derivation logic doesn't apply in V2 — the name is always `"tcg"`.
3. **Filename index**: V1's filename embedding index has no V2 equivalent. If needed, it would be a 4th `@vector_item("filenames", ...)` service.

### Source Files

- V1 config resolution: `rco-base/backend/transform/shared_layer/python/config/config.py` (lines 360-454, 1412-1440)
- V1 filename indexer: `rco-base/backend/transform/shared_layer/python/shared/tools/vector_db/filename_vector_indexer.py`
- V2 vectordb_config model: `services/vectordb_config/src/vectordb_config/models.py`
- V2 claim service: `services/claim_vector_db/src/claim_vector_db/`
- V2 reference service: `services/reference_vector_db/src/reference_vector_db/`
- V2 TCG service: `services/tcg_vector_db/src/tcg_vector_db/`
- V2 infra config: `.maestro/config.yaml` (vector_dbs section)

---

## Verification

After each phase:
```bash
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/<svc>/tests/ -v
```

Final validation:
```bash
UV_INDEX="maestro-local=file://$HOME/.maestro/index/" uv run pytest services/{role,comment,organization,geography,brand,llm_config,system_config,indication,rule,vectordb_config,master_table,prompt}/tests/test_versioning.py -v
```
