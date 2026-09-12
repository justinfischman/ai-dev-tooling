# Implementation Plan: Legacy Forensic Evaluators + Route Compatibility Shim

## Context

The legacy `rco-base` system has 11 domain-specific forensic evaluators (pharma compliance checks for statement accuracy, reference detection, CFL, markdown hallucination, etc.) that are NOT present in the new `rco-base-validation` codebase. The new codebase has 11 *generic* evaluators (llm_judge, f1_score, etc.) that serve a different purpose. We need to port all 11 legacy evaluators to preserve forensic evaluation capability for V1 consumers.

Additionally, several legacy API routes (`/email/list`, `/email/detail`, `/get_email_status`, `/delete_record`) are not served by the new RESTful endpoint structure. A thin deprecation shim will bridge these.

---

## Type Design Philosophy: Generics, Protocols, and ABCs First

Before writing any concrete evaluator, we design the type hierarchy top-down. Every implementation decision starts with: "What generic, protocol, or ABC should this extend — or does one need to be created?"

### Existing ABCs to Leverage

1. **`ForensicEvaluator` (ABC)** — Already exists at `base.py:40`. All 11 domain evaluators extend this (or its child `LlmBasedEvaluator`). No changes needed to the ABC itself.

2. **`LlmBasedEvaluator` (ABC)** — Already exists at `base.py:85`. Provides `_run_per_prediction_loop()` template method. 6 of 11 domain evaluators (Phase 1+2) extend this directly.

3. **`LLM` (ABC from `maestro_llm`)** — The DI resource. Already injected via `ForensicLlmAccess`. We don't modify this.

### New Protocol: `VisionLLM`

The existing `LLM` resource exposes `invoke_structured(prompt, schema)`. Vision evaluators need multimodal invocation. Rather than modifying `LLM`, define a **Protocol** (structural typing — cross-package boundary):

```python
class VisionLLM(Protocol):
    """Capability contract for LLMs that accept image payloads."""
    async def invoke_vision_structured(
        self,
        system_prompt: str,
        human_prompt: str,
        images: Sequence[ImagePayload],
        output_schema: type[TSchema],
    ) -> StructuredResult[TSchema]: ...
```

Why Protocol over ABC: The `LLM` type comes from `maestro_llm` (a separate package). We don't own all implementations. Protocol lets any LLM implementation satisfy this without inheriting from us.

### New Generic: `MultiDimensionEvaluator[TDimension]`

Several legacy evaluators (similarity, tnm, crs, cfl) run **multiple sub-evaluations** and aggregate. This is a recurring pattern worth a generic intermediate:

```python
TDimension = TypeVar("TDimension", bound=str)

class MultiDimensionEvaluator(LlmBasedEvaluator, Generic[TDimension]):
    """Evaluator that runs N named sub-evaluations in parallel and merges metrics."""
    
    dimensions: ClassVar[tuple[str, ...]]  # e.g., ("time_sensitive", "ae_rate", "unsuperiority")
    
    @abstractmethod
    async def _evaluate_dimension(
        self, dimension: str, input_data: EvaluationInput
    ) -> dict[str, float]: ...
    
    async def evaluate(self, input_data: EvaluationInput) -> EvaluationResult:
        """Run all dimensions concurrently, merge metrics, compute overall score."""
        ...
```

Concrete usage:
- `TnmEvaluator(MultiDimensionEvaluator)` with `dimensions = ("time_sensitive", "ae_rate", "unsuperiority")`
- `SimilarityEvaluator(MultiDimensionEvaluator)` with `dimensions = ("statement_match", "match_type", "reference_match")`
- `CrsEvaluator(MultiDimensionEvaluator)` with `dimensions = ("substantiation", "citation_quality", "deeplinking")`
- `CflEvaluator(MultiDimensionEvaluator)` with `dimensions = ("applicability", "compliance", "ragas")`

### New ABC: `VisionEvaluator`

Extends `LlmBasedEvaluator` + composes `VisionLLM` protocol:

```python
class VisionEvaluator(LlmBasedEvaluator):
    """ABC for evaluators requiring page-image analysis via vision LLM."""
    
    @abstractmethod
    async def evaluate(self, input_data: EvaluationInput) -> EvaluationResult: ...
    
    async def _invoke_vision(
        self, system: str, human: str, images: Sequence[ImagePayload], schema: type[TSchema]
    ) -> TSchema:
        """Delegate to vision-capable LLM resource."""
        ...
    
    def _encode_image(self, img_bytes: bytes) -> ImagePayload: ...
    def _crop_region(self, page_b64: str, box: BoundingBox) -> ImagePayload: ...
    def _context_slice(self, page_b64: str, box: BoundingBox) -> ImagePayload: ...
```

### New Protocol: `DeprecatedRouteHandler`

For the shim, define a protocol that all deprecated handlers satisfy so the facade can uniformly apply deprecation headers:

```python
class DeprecatedRouteHandler(Protocol):
    """Handler that serves deprecated routes with sunset metadata."""
    sunset_date: ClassVar[str]
    successor_link: ClassVar[str]
```

### Hierarchy Summary

```
ForensicEvaluator (ABC, exists)
├── LlmBasedEvaluator (ABC, exists)
│   ├── MultiDimensionEvaluator[TDimension] (new Generic ABC)
│   │   ├── TnmEvaluator
│   │   ├── SimilarityEvaluator
│   │   ├── CflEvaluator
│   │   └── CrsEvaluator (also mixes VisionEvaluator capabilities)
│   ├── StatementEvaluator
│   ├── SpellingGrammarEvaluator
│   ├── AotObjectDetectionEvaluator
│   └── VisionEvaluator (new ABC)
│       ├── ReferenceEvaluator
│       ├── MarkdownValidationEvaluator
│       ├── SectionIdentificationEvaluator
│       └── SimilarityTcgEvaluator

VisionLLM (Protocol — structural capability check)
DeprecatedRouteHandler (Protocol — shim contracts)
```

### Decision Rationale

| Type | Why This Type | Why Not Alternative |
|------|--------------|---------------------|
| `VisionLLM` as Protocol | We don't own `maestro_llm` implementations | ABC would require all LLMs to explicitly inherit it |
| `MultiDimensionEvaluator` as Generic ABC | We own all implementations, want enforcement | Protocol is too loose for mandatory `dimensions` class var |
| `VisionEvaluator` as ABC | All 5 vision evaluators share crop/encode methods | Mixin would create diamond inheritance with `MultiDimensionEvaluator` |
| `DeprecatedRouteHandler` as Protocol | Cross-package; facade reads it structurally | ABC would couple the shim package to the facade package |
| `TDimension` bound to `str` | Dimension names are always strings | Literal types are too rigid for a generic |

---

## Part 1: Domain Forensic Evaluators

### File Structure

New sub-package alongside existing generic evaluators:

```
services/forensic_evaluation/src/forensic_evaluation/
  evaluators/
    __init__.py                              # UPDATE: import domain package
    domain/
      __init__.py                            # imports + re-exports all 11
      _vision_mixin.py                       # VisionCapableMixin for multimodal LLM
      _concurrency.py                        # batched_gather utility
      _prompts.py                            # All prompt templates as constants
      _schemas.py                            # Shared Pydantic output schemas
      statement_evaluator.py                 # evaluator_id = "statement"
      reference_evaluator.py                 # evaluator_id = "reference"
      cfl_evaluator.py                       # evaluator_id = "cfl"
      similarity_evaluator.py               # evaluator_id = "similarity"
      markdown_validation_evaluator.py      # evaluator_id = "markdown_validation"
      section_identification_evaluator.py   # evaluator_id = "section_identification"
      spelling_grammar_evaluator.py         # evaluator_id = "spelling_grammar"
      aot_object_detection_evaluator.py     # evaluator_id = "aot_object_detection"
      similarity_tcg_evaluator.py           # evaluator_id = "similarity_tcg"
      tnm_evaluator.py                      # evaluator_id = "tnm"
      crs_evaluator.py                      # evaluator_id = "crs"
    domain/tests/
      test_statement_evaluator.py
      test_reference_evaluator.py
      ... (one per evaluator)
      test_vision_mixin.py
      test_concurrency.py
```

### Infrastructure Files (Phase 0)

**`_protocols.py`** — Type contracts for cross-boundary capabilities:
- `VisionLLM(Protocol)` — multimodal invoke capability
- `ImagePayload = TypedDict("ImagePayload", {"data": str, "media_type": str})`
- `BoundingBox = TypedDict("BoundingBox", {"x1": float, "y1": float, "x2": float, "y2": float})`

**`_base.py`** — New ABCs and generics for the domain evaluator hierarchy:
- `VisionEvaluator(LlmBasedEvaluator)` ABC — adds `_invoke_vision()`, `_crop_region()`, `_context_slice()`, `_encode_image()`
- `MultiDimensionEvaluator(LlmBasedEvaluator, Generic[TDimension])` — abstract `_evaluate_dimension()`, concrete `evaluate()` that gathers + merges

**`_concurrency.py`** — `batched_gather(items, func, max_concurrency)`:
- Uses `asyncio.Semaphore` to limit concurrent LLM calls
- Generic: `async def batched_gather(items: Sequence[T], func: Callable[[T], Awaitable[R]], max_concurrency: int) -> list[R]`
- Default concurrency from `EvaluationInput.metadata.get("max_concurrency", 10)`

**`_prompts.py`** — All prompt templates as module-level string constants:
- Copied VERBATIM from legacy source files
- Each named `PROMPT_{EVALUATOR}_{VARIANT}` (e.g., `PROMPT_MARKDOWN_VALIDATION`, `PROMPT_SECTION_IDENTIFICATION`)
- Source files:
  - `rco-base/backend/transform/forensic_update/src/evaluations/markdown_validator.py` (lines 114-173)
  - `rco-base/backend/transform/forensic_update/src/evaluations/section_identification_validator.py` (lines 80-117)
  - `rco-base/backend/transform/forensic_update/src/evaluations/eval_spelling_grammar.py`
  - `rco-base/backend/transform/forensic_update/src/evaluations/eval_match_types.py`
  - `rco-base/backend/transform/forensic_update/src/evaluations/eval_tcg_similarity.py`
  - `rco-base/backend/transform/forensic_update/src/evaluations/time_sensitive_claims.py`
  - `rco-base/backend/transform/forensic_update/src/evaluations/eval_references.py`
  - `rco-base/backend/transform/forensic_update/src/evaluations/crs_eval_runner.py`

**`_schemas.py`** — Shared Pydantic output models for LLM structured responses:
- `MarkdownValidationOutput` (materiality_verdict, section_summary_verdict, content_hallucination_verdict, superscript_hallucination_verdict, section_summary_rating, reasoning)
- `SectionIdentificationOutput` (section_verdict, reasoning)
- `SpellingGrammarOutput` (mistake_verdict, feedback, missed_mistakes)
- `SimilarityMatchOutput` (statement_match_verdict, match_type_verdict, reference_verdict, reasoning)
- `CrsSubstantiationOutput`, `TcgMatchOutput`, `TnmTimeSensitiveOutput`
- All with field validators matching legacy (e.g., verdict must be "Correct"/"Incorrect")

### Implementation Order

| Phase | Evaluator | Extends | Key Source File |
|-------|-----------|---------|-----------------|
| 0 | `_protocols.py` | — | New file (VisionLLM Protocol, ImagePayload, BoundingBox) |
| 0 | `_base.py` | — | New file (VisionEvaluator ABC, MultiDimensionEvaluator Generic) |
| 0 | `_concurrency.py` | — | New file (batched_gather generic utility) |
| 0 | `_prompts.py` | — | Verbatim prompts from legacy |
| 0 | `_schemas.py` | — | Pydantic structured output models |
| 1 | `statement` | `LlmBasedEvaluator` | `eval_statements.py` |
| 1 | `aot_object_detection` | `LlmBasedEvaluator` | `aot_eval_runner.py` |
| 1 | `spelling_grammar` | `LlmBasedEvaluator` | `eval_spelling_grammar.py` |
| 2 | `similarity` | `MultiDimensionEvaluator` | `eval_match_types.py` |
| 2 | `cfl` | `MultiDimensionEvaluator` | `cfl_applicability_processor.py` + `cfl_ragas_processor.py` |
| 2 | `tnm` | `MultiDimensionEvaluator` | `time_sensitive_claims.py` + `unsuperiority_claims_eval.py` + `eval_ae_check.py` |
| 3 | `reference` | `VisionEvaluator` | `eval_references.py` |
| 3 | `markdown_validation` | `VisionEvaluator` | `markdown_validator.py` |
| 3 | `section_identification` | `VisionEvaluator` | `section_identification_validator.py` |
| 3 | `similarity_tcg` | `VisionEvaluator` | `eval_tcg_similarity.py` + `eval_tcg_extraction.py` |
| 3 | `crs` | `VisionEvaluator` + `MultiDimensionEvaluator` | `crs_eval_runner.py` + `crs_deeplinking_processor.py` |

**Note on CRS**: It needs both vision (deeplinking) AND multi-dimension (substantiation + citation + deeplinking). Use composition: `CrsEvaluator(VisionEvaluator)` with the multi-dimension pattern implemented internally (not via inheritance) to avoid diamond. It implements `_evaluate_dimension` as a regular method pattern without the Generic ABC.

### Per-Evaluator Contract (all must produce)

Each evaluator's `evaluate()` returns `EvaluationResult` with:
- `evaluator_id`: Matches legacy registration name exactly
- `score`: 0.0–1.0 normalized
- `metrics`: Dict with legacy-compatible keys (e.g., `{"total": N, "correct": M, "accuracy": M/N}`)
- `details`: Full per-item breakdown for row-level inspection
- `passed`: Based on legacy threshold logic

### Input Convention

`EvaluationInput.metadata` carries domain-specific data:
- `page_number: int` — 0-based page index
- `page_images: list[str]` — base64-encoded page PNGs (for vision evaluators)
- `statements: list[dict]` — statement data from pipeline output
- `visual_elements: list[dict]` — TCG/visual element data
- `rco_master_id: str` — tenant isolation key
- `s3_bucket: str` — resource bucket name
- `max_concurrency: int` — LLM call limit (default 10)
- `batch_size: int` — processing batch size (default 10)

---

## Part 2: Route Compatibility Shim

### Location

```
services/legacy_compat/
  src/legacy_compat/
    __init__.py
    handler.py          # LegacyCompatHandler
    _response.py        # Response wrapping utilities
  pyproject.toml
  tests/
    test_handler.py
```

Or alternatively, as a handler within the existing `asset` service if that's simpler. Decision: **new minimal service** — keeps deprecation scope isolated and easy to delete later.

### Routes

| Legacy Route | Method | Params | New Behavior | Response Shape |
|---|---|---|---|---|
| `/email/list` | GET | `?page=&limit=&status=&next_page_token=` | Query `UploadedAssetV1Repo` via status GSI, generate presigned URLs | `{"statusCode": 200, "body": {"items": [...], "pagination": {...}, "total": N}}` |
| `/email/detail` | GET | `?id=` | Get single item from `UploadedAssetV1Repo`, list S3 page thumbnails | `{"statusCode": 200, "body": {item_fields...}}` |
| `/get_email_status` | GET | `?id=` | Get item, project status fields only | `{"statusCode": 200, "body": {"id": ..., "AssetStatus": ..., "PageCount": ...}}` |
| `/delete_record` | GET | `?id=` | Get item, update `AssetStatus = "deleted"` | `{"statusCode": 200, "body": {"message": "Record deleted successfully"}}` |
| `/delete_record` | POST | body `{"ids": [...]}` | Bulk soft-delete | `{"statusCode": 200, "body": {"message": "...", "success": [...], "failed": [...], "summary": {...}}}` |

### Deprecation Headers (all responses)

```
Deprecation: true
Sunset: 2026-09-01
Link: </v2/assets>; rel="successor"
```

### Implementation Pattern — `@versioned_model` + `VersionedHandler`

Use the same versioning pattern as `JobsHandler`: define canonical (v2) models with `@versioned_model` linking back to v1 shapes. The `VersionedHandler` base class auto-adapts responses based on request version.

**Models** (`models.py`):
```python
@versioned_model("uploaded_asset", version="v1")
class UploadedAssetV1Response(Model):
    """V1 response shape matching legacy Lambda output envelope."""
    id: str
    FileName: str
    AssetStatus: str
    PageCount: int | None = None
    ...

@versioned_model(
    "uploaded_asset",
    version="v2",
    previous=UploadedAssetV1Response,
    adapter=_AssetV1Adapter(),
)
class UploadedAssetResponse(Model):
    """Canonical (v2) response — RESTful naming, richer metadata."""
    asset_id: str
    file_name: str
    status: str
    page_count: int | None = None
    ...
```

**Handler** (`handler.py`):
```python
class LegacyCompatHandler(VersionedHandler[HttpTrigger]):
    """Thin shim for deprecated legacy routes. Satisfies DeprecatedRouteHandler protocol.
    
    Uses @versioned_model so V1 callers get legacy-shaped responses automatically.
    """
    
    service_name: ClassVar[str] = "legacy_compat"
    canonical_model = UploadedAssetResponse
    sunset_date: ClassVar[str] = "2026-09-01"
    successor_link: ClassVar[str] = "/v2/assets"
    
    asset_repo = provide(UploadedAssetV1Repo)
    file_store = provide(ResourcesFileStoreAccess)
    
    @get("/email/list")
    async def get_email_list(self, trigger: HttpTrigger) -> ...: ...
    
    @get("/get_email_status")
    async def get_email_status(self, trigger: HttpTrigger) -> ...: ...
    
    @get("/delete_record")
    async def delete_record(self, trigger: HttpTrigger) -> ...: ...
```

Deprecation headers added via a response middleware hook on the handler (or explicit per-method).

Mount in facade at `base_path: ""` (root-level, like admin).

---

## Part 3: Integration Wiring

### Update `evaluators/__init__.py`

Add import of `forensic_evaluation.evaluators.domain` to ensure domain evaluators register at import time.

### Update `ForensicEvaluationService`

No changes needed — the service already resolves evaluators dynamically via `get_evaluator(eid)`. Domain evaluators register themselves via `@register_evaluator` decorator.

### Facade Mount (shim only)

Add `"legacy_compat"` domain in `apps/facade/_domains.py` with `base_path: ""`.

---

## Verification

1. **Registry check**: `len(list_evaluators()) == 22` (11 generic + 11 domain)
2. **TDD per evaluator**: Each evaluator gets tests BEFORE implementation:
   - No-LLM stub test (returns zero result gracefully)
   - Mocked LLM test (verifies prompt template is used correctly)
   - Metrics schema test (all expected keys present)
   - Threshold boundary test (passed/failed matches legacy logic)
3. **Prompt fidelity**: Assert prompts match legacy source verbatim (snapshot tests)
4. **Shim contract tests**: HTTP tests against all 5 route variants checking:
   - Correct status codes (200, 400, 404, 500)
   - Deprecation headers present
   - Response body matches legacy shape exactly
5. **Integration**: Run `ForensicEvaluationService.evaluate_page()` with domain evaluator IDs
6. **Build**: `uv build` for forensic_evaluation and legacy_compat packages
7. **Full test suite**: `UV_INDEX=... uv run pytest services/forensic_evaluation/tests/ -v`

---

## Pilot Strategy

**Pilot evaluator**: `statement` (Phase 1, simplest, no vision, well-documented metrics)

1. Write `_prompts.py` with statement prompt
2. Write `_schemas.py` with statement output schema
3. Write `_concurrency.py`
4. Write test for `StatementEvaluator`
5. Implement `StatementEvaluator`
6. Build + test + verify registration
7. Then apply pattern to remaining Phase 1 evaluators
8. Then Phase 2, then Phase 3

**Pilot shim route**: `GET /get_email_status?id=` (simplest — single DynamoDB get + projection)
