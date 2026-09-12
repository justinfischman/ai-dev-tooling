# Plan: Artifact Scoping, Tactic Base Unification, and Pipeline Resumability

## Context

The completed Phase 3-7 refactor introduced `parent_base_path` as a universal linking mechanism between parent assets and their derived file artifacts. That was correct for `PageImage` (a version-level artifact), but was incorrectly extended to `PageAnalysisResult` and `MergedDocument` — which are run-level artifacts. The result is an inconsistency right in the middle of the pipeline:

| Model | Current path pattern | Tier | Correct? |
|---|---|---|---|
| `PageImage` | `assets/{tactic_id}/{version}/pages/{n}/image.png` | Version | ✓ |
| `ThumbnailFile` | `assets/{tactic_id}/{version}/pages/{n}/thumbnail.png` | Version | ✓ |
| `PageAnalysisResult` | `{parent_base_path}/analysis/page_{n}.json` | Version (wrong) | ✗ |
| `MergedDocument` | `{parent_base_path}/merged/merged_document.json` | Version (wrong) | ✗ |
| `ExtractionResult` | `{rco_master_id}/processed_data/{job_id}/...` | Run | ✓ |
| `ConsolidatedOutput` | `{rco_master_id}/processed_data/{job_id}/...` | Run | ✓ |
| `MaterialityResult` | `{rco_master_id}/processed_data/{job_id}/...` | Run | ✓ |

A second issue: `DraftTacticItem` and `AfdTacticItem` are structurally identical except for their ID field, storage location, and 2 AFD-only fields — but they duplicate `_VersionedMixin`/`_AfdVersionedMixin` and `_RcoLinkedMixin`/`_AfdRcoLinkedMixin` which are literally the same code. No shared base or protocol exists for "any tactic document."

A third issue: pipeline reruns restart from scratch. There is no checkpoint concept, and because intermediate artifacts can be overwritten by reruns, there is no reliable state to resume from.

---

## Architecture: Two-Tier Artifact Model

All pipeline artifacts belong to one of two tiers:

**Tier 1 — Version artifacts**: stable for a given tactic PDF version; deterministic given the same input (same file → same bytes → same rendering). Reuse is desirable across pipeline runs.
- `tactic.pdf` (the source)
- `PageImage` (rendered page)
- `ThumbnailFile` / `AnnotatedPageFile` (derivatives of PageImage)

**Tier 2 — Run artifacts**: produced by one pipeline execution. Analysis results depend on model version, pipeline config, and external service state — they are NOT deterministic across reruns and SHOULD NOT be overwritten silently.
- `PageAnalysisResult` (OCR/layout output)
- `MergedDocument` (combined document representation)
- `ExtractionResult`, `ConsolidatedOutput`, `MaterialityResult` (downstream analysis)
- All of `_processed_data.py` already follows this tier

**The rule**: Tier 1 artifact paths encode `{tactic_id}/{version}`. Tier 2 artifact paths encode `{rco_master_id}/{job_id}` (the established `_PROCESSED_DATA` pattern).

---

## Problem: The Tier Bridge

`PageAnalysisResult` (Tier 2) is produced by `PageProcessorStep`, which receives a `PageImage` (Tier 1). But `PageImage` currently carries only `parent_base_path` — no `rco_master_id` or `job_id`. The step has no job context to write the analysis result at the correct path.

The bridge: **`PageImage` should carry `rco_master_id` and `job_id` as metadata fields** (NOT in the path — the image path stays version-scoped). These fields propagate through the pipeline so that every downstream step can write job-scoped artifacts.

**How `InitStep` gets `job_id`**: `AotInitHandler` already extracts `job_id` from `trigger.payload` (line 55-56 of `handlers.py`). It currently discards this after setting `TraceContext`. The handler should pass job context to the step before `execute()`, via a `set_run_context(job_id, rco_master_id)` method on `InitStep` (explicit, testable, does not pollute the `PipelineStep` interface).

---

## Part 1: Fix Artifact Scoping

### Changes to `_pipeline_inputs.py` and `_paths.py`

**`PageImage`** — add bridge metadata fields (path unchanged):
```python
class PageImage(BinaryFileItem, ThumbnailedMixin, AnnotatableMixin):
    parent_base_path: str = ""    # version-scoped path (unchanged)
    page_number: int = 0
    width: int = 0
    height: int = 0
    source_pdf_path: str = ""
    rco_master_id: str = ""       # NEW: for downstream job-scoped artifacts
    job_id: str = ""              # NEW: for downstream job-scoped artifacts
```

`from_parent()` unchanged — caller passes `rco_master_id` and `job_id` as `**kwargs`.

**`PageAnalysisResult`** — move from version-scoped to job-scoped (remove `parent_base_path`):
```python
# New path template in _paths.py:
_PAGE_ANALYSIS_RESULTS = _PROCESSED_DATA + "page_analysis/"
# Filename: "page_{page_number}.json"

class PageAnalysisResult(JsonFileItem):
    rco_master_id: str = ""
    job_id: str = ""
    page_number: int = 0
    boxes: list[dict[str, object]] = ...
    text_regions: list[dict[str, object]] = ...
    ocr_data: dict[str, object] = ...
    # parent_base_path REMOVED
```

**`MergedDocument`** — same move:
```python
# New path: _PROCESSED_DATA + "merged_document.json"
class MergedDocument(JsonFileItem):
    rco_master_id: str = ""
    job_id: str = ""
    page_count: int = 0
    merged_text: str = ""
    section_map: dict[str, object] = ...
    # parent_base_path REMOVED
```

**`ExtractionResult`, `ConsolidatedOutput`, `MaterialityResult`**: remove the orphaned `parent_base_path` field added in Phase 4/5 — it was never used in their paths and is now unnecessary.

### Changes to `steps.py` and `handlers.py`

**`InitStep`** — add `set_run_context()`:
```python
class InitStep(PipelineStep[DraftTacticItem, list[PageImage]], Service, ObservableMixin):
    _run_job_id: str = ""
    _run_rco_master_id: str = ""

    def set_run_context(self, job_id: str, rco_master_id: str) -> None:
        self._run_job_id = job_id
        self._run_rco_master_id = rco_master_id

    async def execute(self, input_data: DraftTacticItem) -> list[PageImage]:
        ...
        img = PageImage.from_parent(
            input_data,
            page_number=page.page_number,
            width=page.width,
            height=page.height,
            source_pdf_path=input_data.file_path,
            rco_master_id=self._run_rco_master_id or input_data.rco_master_id,
            job_id=self._run_job_id,
        )
```

**`AotInitHandler`** — call `set_run_context` before `execute`:
```python
self.step().set_run_context(job_id=job_id, rco_master_id=rco_master_id)
pages = await self.step().execute(body)
```

**`PageProcessorStep`** — use `rco_master_id` and `job_id` from `PageImage`:
```python
result = PageAnalysisResult(
    rco_master_id=input_data.rco_master_id,
    job_id=input_data.job_id,
    page_number=input_data.page_number,
    ...
)
```

**`MergeStep`** — use `rco_master_id` and `job_id` from first `PageAnalysisResult`:
```python
result = MergedDocument(
    rco_master_id=first.rco_master_id,
    job_id=first.job_id,
    page_count=len(merged.pages),
    ...
)
```

**`_extraction_steps.py`** — already uses `rco_master_id + job_id`; `parent_base_path` passthrough can be removed since `MergedDocument` no longer has it.

### Path constant cleanup in `_paths.py`

```python
# Remove:
_PAGE_ANALYSIS = "{parent_base_path}/analysis/"
_MERGED_DATA = "{parent_base_path}/merged/"

# Add:
_PAGE_ANALYSIS_RESULTS = _PROCESSED_DATA + "page_analysis/"   # job-scoped
_MERGED_DATA = _PROCESSED_DATA                                 # same as _PROCESSED_DATA, just merges into the family
```

---

## Part 2: Tactic Base Unification

### Problem

`_VersionedMixin` and `_AfdVersionedMixin` are identical. `_RcoLinkedMixin` and `_AfdRcoLinkedMixin` are identical. `get_base_path()` and `get_processing_status()` are identical on both models. No shared base or Protocol allows writing code that accepts "any tactic document."

### Proposed Solution

Create `TacticDocumentBase` as a typed abstract base capturing all shared fields. The concrete decorators (`@database_item`, `@file_item`) stay on the leaf classes since they reference concrete field names in their templates.

**Where to define it**: In `services/asset/src/asset/models.py`. The `document` service imports from `asset` — AFD tactics are a subtype of asset, and this creates one explicit, intentional cross-service dependency rather than a new package.

**Confirmed: asset service as tactic base owner**:

```python
# services/asset/src/asset/models.py  — new shared base
class _TacticVersionedMixin:
    version: str = ""
    asset_status: str = "pending"
    change_summary: str = ""

class _TacticRcoLinkedMixin:
    rco_master_id: str = ""
```

Alternatively, merge into a single `_TacticBaseMixin`:
```python
class _TacticBaseMixin:
    version: str = ""
    asset_status: str = "pending"
    change_summary: str = ""
    rco_master_id: str = ""
    tactic_type: str = ""
    audience: str = ""
    page_count: int = 0

    def get_base_path(self) -> str:
        """Return directory portion of file_path for sub-asset construction."""
        path: str = getattr(self, "file_path", "")
        if not path:
            return ""
        parts = path.rsplit("/", 1)
        return parts[0] if len(parts) > 1 else ""

    def get_processing_status(self) -> str:
        return self.asset_status or ""
```

`DraftTacticItem` replaces `_VersionedMixin + _RcoLinkedMixin` with `_TacticBaseMixin`.
`AfdTacticItem` imports `_TacticBaseMixin` from `asset` and replaces its duplicate mixins.

**What this enables**: Any handler or service that accepts a `HasBasePath` OR a duck-typed "tactic" can now work uniformly with `DraftTacticItem` and `AfdTacticItem`. The `PageImage.from_parent()` factory already works with both via `HasBasePath` — no change needed there.

### Protocol for "any tactic" (cross-package)

Define `HasTacticBase` Protocol in `resource_files._pipeline_inputs` alongside `HasBasePath`:
```python
@runtime_checkable
class HasTacticBase(Protocol):
    tactic_type: str
    audience: str
    page_count: int
    rco_master_id: str
    asset_status: str
    def get_base_path(self) -> str: ...
    def get_processing_status(self) -> str: ...
```

Alternatively, if `src/` restriction is lifted, these Protocols belong in `src/di-testing/core/src/core/capabilities/`.

---

## Part 3: Pipeline Resumability Design

### Problem

Pipeline reruns restart from scratch. No step checks whether its output already exists. There is no way to resume from step N without re-running steps 1..N-1.

### Requirements for resumability

1. All run artifacts must be at **deterministic, job-scoped paths** (Part 1 achieves this)
2. Steps must be able to **detect existing output** and return it instead of re-running
3. The `JobItem` must **record which steps have completed** and where their outputs are

### Design

**Step idempotency protocol**:

Each `PipelineStep` gets a `check_existing` method and an optional `force_rerun` flag:
```python
class PipelineStep(Generic[TInput, TOutput]):
    async def execute(self, input_data: TInput, force_rerun: bool = False) -> TOutput:
        if not force_rerun:
            existing = await self.load_existing(input_data)
            if existing is not None:
                return existing
        return await self._run(input_data)

    async def load_existing(self, input_data: TInput) -> TOutput | None:
        """Return cached output if it exists; None if the step must run."""
        return None  # default: always run (opt-in by overriding)
```

`InitStep` overrides `load_existing`: check if the first page image exists at the version path; if yes, reconstruct and return the page list.

`PageProcessorStep` overrides `load_existing`: check if `PageAnalysisResult` exists at `{rco}/{job}/page_analysis/page_{n}.json`.

`MergeStep`, `ExtractionStep` etc. similarly.

**JobItem checkpoint tracking** (additive field):

```python
class JobItem(DatabaseItem, ...):
    ...
    stage_outputs: dict[str, str] = Field(
        default_factory=dict,
        description="Maps stage name to its primary artifact S3 key for checkpoint resumability"
    )
```

Each step writes its primary output key to this map after completion (via a `JobService.record_stage_output(job_id, stage_name, artifact_key)` call). On rerun, the orchestrator can check this map to inject existing outputs at the pipeline entry point for that stage.

**Rerun modes**:
- `"full"` — start from scratch (current behavior, ignore all existing artifacts)
- `"resume"` — skip steps whose `stage_outputs` are populated in `JobItem`
- `"from:PageProcessor"` — skip stages before `PageProcessor`, rerun from that point

### Implementation scope

Part 3 is a **design phase** for this plan. Implementation should follow once Part 1 is stable:
1. Part 1 (artifact scoping) is a prerequisite — all outputs must be at stable, deterministic paths before idempotency checks are meaningful
2. The `load_existing` override can be added to each step incrementally
3. `stage_outputs` field is additive and safe to add to `JobItem` now

---

## Open Questions

1. **`TacticDocumentBase` location**: Decided — lives in `services/asset/`. The `document` service will import `_TacticBaseMixin` from `asset`. This creates one intentional cross-service dependency.

2. **`InitStep.set_run_context()` pattern**: Is the explicit `set_run_context()` before `execute()` pattern acceptable? Alternative is to change `PipelineStep.execute()` signature to accept an optional `RunContext` second argument — more formal but changes the interface.

3. **PageImage version reuse across jobs**: The current design lets `InitStep` skip re-rendering pages if they already exist (idempotency). This means one job "owns" the canonical page renders for a version. Should this be tracked explicitly (e.g., `DraftTacticItem.pages_rendered_by_job_id: str`) to distinguish "pages not yet rendered" from "pages rendered by job X"?

---

## Dependency Order

```
Part 1a: Add rco_master_id + job_id to PageImage (additive, safe)
    └── Part 1b: Move PageAnalysisResult + MergedDocument to job-scoped paths
            └── Part 1c: Update steps.py and handlers.py to populate bridge fields
                    └── Part 1d: Clean up orphaned parent_base_path fields from
                                 ExtractionResult, ConsolidatedOutput, MaterialityResult

Part 2: Tactic base unification (independent of Part 1, can run in parallel)

Part 3: Pipeline resumability — depends on Part 1 (stable paths)
```

---

## Verification

After Part 1:
- `pytest services/resource_files/tests/` — path tests pass with new job-scoped templates
- `pytest services/aot_pipeline/tests/` — `PageProcessorStep` writes `PageAnalysisResult` at `{rco}/{job}/page_analysis/page_{n}.json`; `MergeStep` writes `MergedDocument` at `{rco}/{job}/merged_document.json`
- Confirm: `ExtractionStep.execute(merged_doc)` still reads `merged_doc.rco_master_id + job_id` correctly

After Part 2:
- `pytest services/asset/tests/` and `pytest services/document/tests/` — `DraftTacticItem` and `AfdTacticItem` both satisfy `HasTacticBase`; shared fields work correctly

After Part 3 (design only, no test yet):
- Design review: does each step have a deterministic output key given its input?
- Does `JobItem.stage_outputs` capture enough to reconstruct pipeline state on rerun?
