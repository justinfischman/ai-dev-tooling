# `run_job` Pipeline — Data Flow Audit & Fix Plan

## Context

This plan documents a full end-to-end data flow audit of `workflows/run_job.py` and its dependencies. The goal was to verify that every expected variable, file, and state field is correctly set, passed, and saved through the pipeline. Two critical bugs were confirmed, plus three lower-priority issues. All are fixable with surgical changes to three files.

---

## Critical Files

| File | Role |
|---|---|
| `workflows/run_job.py` | Top-level pipeline definition |
| `workflows/statement_check.py` | Statement fan-out sub-pipeline (MapNode) |
| `workflows/aot_intake.py` | AOT intake sub-pipeline (AOTStep0) |
| `workflows/_shared.py` | `job_completion_nodes()` factory — error handling |
| `workflows/tests/test_shared.py` | Has existing test at line 49 asserting buggy `$.error` path — **must be updated** |
| `services/job/src/job/worker_handler.py` | `on_validate_job`, `on_build_summary` |
| `services/resource_files/src/resource_files/_pipeline_inputs.py` | `ConsolidatedOutput`, `ExtractionResult` models |

---

## Issue 1 — CRITICAL: `ValidateJob` Missing `result_path` Destroys State

### Root Cause
`ValidateJob` in `run_job.py` (line 35–48) has no `result_path`. Per framework semantics (`_local.py:_execute_task`):
```python
if node.result_path:
    output = set_at(payload, node.result_path, result)
else:
    output = result  # ← entire state replaced by task output
```
`on_validate_job` returns `{"job_id": "...", "status": "validated"}` (2 keys only). The initial execution input from `job_payload` — which contains `rco_master_id`, `aot_request` — is **completely replaced**.

### Cascading Failures
| Step | Reads | Impact |
|---|---|---|
| `AOTStep0` | `$.aot_request` | `input_path="$.aot_request"` resolves to `None` |
| `PrepareStatementChecks` | `$.rco_master_id`, `$.aot_request.tactic_type`, `$.aot_request.audience` | All resolve to `None` |
| `TacticCheckTask` | `$.rco_master_id`, `$.aot_request.tactic_type`, `$.aot_request.audience` | All resolve to `None` |
| `BuildPipelineSummary` | `$.consolidation_output` | Missing |

### Fix
**File:** `workflows/run_job.py`

Add `result_path="$.validation"` to `ValidateJob` so the 2-key validation response is merged into state at `$.validation` while all original fields (`rco_master_id`, `aot_request`, etc.) are preserved:

```python
"ValidateJob": TaskNode(
    app="jobs",
    next="AotIntake",
    result_path="$.validation",   # ← ADD THIS
    parameters={
        "job_id.$": "$.job_id",
    },
    catch=[...],
),
```

### Test
- Write `test_validate_job_has_result_path` in `workflows/tests/test_run_job.py`:
  ```python
  def test_validate_job_has_result_path(self) -> None:
      node = run_job_pipeline.nodes["ValidateJob"]
      assert isinstance(node, TaskNode)
      assert node.result_path == "$.validation"
  ```
- Add integration assertion in `test_pipeline_composition.py` that after `ValidateJob` step, original `aot_request` and `rco_master_id` remain in state.

---

## Issue 2 — CRITICAL: `StatementCheckMap` Missing `parameters` — Context Not Injected

### Root Cause
`StatementCheckMap` in `statement_check.py` (line ~68) has **no `parameters` field**. Per framework behavior (`_local.py:_run_item`):
```python
item_payload = dict(item)   # only item dict, no outer context
if node.parameters:
    item_payload = {**item_payload, **parent_context}   # outer context injected only with parameters
```
Tests confirm: `test_map_without_parameters_passes_item_only` — without `parameters`, each iterator step receives **only the statement dict item**.

`StatementCheckPrep` reads `payload.get("job_id")`, and the check branches read `$.job_id`, `$.rco_master_id`, `$.tactic_type`, `$.audience`. None of these are in the raw statement dict from `consolidation_output.statements`. They silently resolve to `None`.

### State Available Before MapNode
After `PrepareStatementChecks` PassNode, outer state = `{statementChecks, job_id, rco_master_id, tactic_type, audience}`. All 4 context keys are in the parent state and can be injected.

### Fix
**File:** `workflows/statement_check.py`

Add `parameters` to `StatementCheckMap`:

```python
"StatementCheckMap": MapNode(
    items_path="$.statementChecks",
    max_concurrency=20,
    parameters={                             # ← ADD THIS BLOCK
        "job_id.$": "$.job_id",
        "rco_master_id.$": "$.rco_master_id",
        "tactic_type.$": "$.tactic_type",
        "audience.$": "$.audience",
    },
    iterator=PipelineDefinition(...),        # unchanged
    result_path="$.check_results",
    ...
),
```

### Test
- Add `test_statement_check_map_injects_context_keys` in `workflows/tests/test_statement_check.py`:
  ```python
  def test_statement_check_map_injects_context_keys(self) -> None:
      map_node = statement_check_pipeline.nodes["StatementCheckMap"]
      assert isinstance(map_node, MapNode)
      assert map_node.parameters is not None
      assert "job_id.$" in map_node.parameters
      assert "rco_master_id.$" in map_node.parameters
      assert "tactic_type.$" in map_node.parameters
      assert "audience.$" in map_node.parameters
  ```
- Add integration test verifying that `StatementCheckPrep` receives `job_id`, `rco_master_id`, `tactic_type`, `audience` in `test_pipeline_composition.py`.

---

## Issue 3 — MEDIUM: `$.error` Stored as Dict String Instead of Message

### Root Cause
`_shared.py:job_completion_nodes()` sends `"error_message.$": "$.error"`. In Step Functions, `$.error` is set by catch blocks and contains `{"Error": "ErrorType", "Cause": "human-readable message"}`. `JobCompletionHandler` coerces via `str()`, storing `"{'Error': '...', 'Cause': '...'}"` in the database — unreadable.

### Fix
**File:** `workflows/_shared.py` (line 56)

Change `error_message` to extract just the Cause:
```python
"error_message.$": "$.error.Cause",   # was: "$.error"
```

**Validated:** AWS Step Functions catch blocks always write `{"Error": "...", "Cause": "..."}` at `result_path`. `$.error.Cause` resolves correctly via `_jsonpath.resolve()`. All catch callers of `job_completion_nodes()` (`run_job.py`, `reference_ingestion.py`, `afd_tactic_ingestion.py`) set `result_path="$.error"` — all follow the same pattern.

**Scope confirmed:** `grep -rn "error_message" workflows/` returns exactly two lines — `_shared.py:56` and `test_shared.py:49`. No sub-pipeline or child node defines an inline `error_message.$` parameter independently. The single fix in `_shared.py` propagates to all callers automatically. `golden_data.py` defines its own `JobCompletionWithError` with no `parameters` block at all — unaffected.

> **Local executor note:** `_local.py` does not implement `CatchConfig` routing — catch blocks are silently ignored during local execution. The fix is only exercised in real AWS Step Functions. Local tests for the error path must manually construct payloads with `{"error": {"Error": "...", "Cause": "..."}}`.

### Tests
**Must update existing test** — `workflows/tests/test_shared.py` line 49 currently asserts the buggy path:
```python
assert params["error_message.$"] == "$.error"   # ← will fail after fix; update to "$.error.Cause"
```
Update to: `assert params["error_message.$"] == "$.error.Cause"`

Add behavioral test in `workflows/tests/test_shared.py`:
```python
def test_job_completion_with_error_extracts_cause(self) -> None:
    nodes = job_completion_nodes("my_pipeline")
    params = nodes["JobCompletionWithError"].parameters
    assert params["error_message.$"] == "$.error.Cause"
```

---

## Issue 4 — LOW: `job_id` Not Passed to `AOTStep0` (Trace Context Gap)

### Root Cause
`aot_intake.py:AOTStep0` uses `input_path="$.aot_request"` which passes only the `aot_request` sub-object. `AotInitHandler.on_init` reads `raw_payload.get("job_id", "")` from `trigger.payload` (line 55–56), but the payload IS only the `aot_request` content — no `job_id` key. Trace context is not set for the init step.

**Non-fatal:** handler gracefully defaults to `""`. Pipeline does not break, only trace context is incomplete.

### Fix
**File:** `workflows/aot_intake.py`

Replace `input_path` with explicit `parameters`. The seven `DraftTacticFile` domain fields are listed exactly:
```python
"AOTStep0": TaskNode(
    app="aot_init",
    next="AOTStep1Map",
    timeout=3600,
    parameters={                                      # ← REPLACE input_path with this
        "job_id.$": "$.job_id",
        "rco_master_id.$": "$.aot_request.rco_master_id",
        "id.$": "$.aot_request.id",
        "tactic_type.$": "$.aot_request.tactic_type",
        "brand_id.$": "$.aot_request.brand_id",
        "org_id.$": "$.aot_request.org_id",
        "audience.$": "$.aot_request.audience",
        "page_count.$": "$.aot_request.page_count",
    },
    result_path="$.aot_prep_output",
    retry=ECS_RETRY,
    catch=_catch,
),
```

**Validated safe:** `DraftTacticFile` (`services/resource_files/src/resource_files/_pipeline_inputs.py`) uses `core.model.Model` which sets `ConfigDict(frozen=True)` only — no `extra="forbid"`. Pydantic silently ignores the extra `job_id` key during `model_validate`, so the body deserialization will not fail. `trigger.payload` carries the raw unmodified dict before body parsing, so `raw_payload.get("job_id", "")` succeeds after the fix. `input_path` must be fully removed (not kept alongside `parameters`).

**`AOTStep1Map` unaffected:** `InitStep.execute` sets `PageImage.job_id = input_data.id` (from `DraftTacticFile.id`, which IS in the parameters). Each page item in `$.aot_prep_output.pages` already carries `job_id` embedded. No `parameters` change needed on `AOTStep1Map`.

### Test
- No existing test asserts `AOTStep0.input_path` (unlike `AOTStep2` which is tested separately). Add `test_aot_step0_passes_job_id` in `workflows/tests/test_aot_pipelines.py`:
  ```python
  def test_aot_step0_passes_job_id(self) -> None:
      node = aot_intake_pipeline.nodes["AOTStep0"]
      assert isinstance(node, TaskNode)
      assert node.input_path is None
      assert node.parameters is not None
      assert "job_id.$" in node.parameters
  ```

---

## Issue 5 — MINOR: Dead `action` Parameter in `BuildPipelineSummary`

### Root Cause
`run_job.py:BuildPipelineSummary` sends `"action": "build_pipeline_summary"`. The handler routes via `@route(state_name="BuildPipelineSummary")`, never reads `action`. The key is silently ignored but adds noise.

### Fix
**File:** `workflows/run_job.py`

Remove `"action": "build_pipeline_summary"` from `BuildPipelineSummary.parameters`.

### Test
No existing test asserts `"action"` is present in `BuildPipelineSummary.parameters` — `test_build_pipeline_summary_node` only checks `app` and `next`. No test changes needed for removal. Optionally add a new test asserting `"action"` is NOT in `node.parameters` as a regression guard.

---

## Non-Issues (Confirmed Intentional)

| Item | Why It's OK |
|---|---|
| `ref_persist_error` discarded after `PrepareStatementChecks` | Soft-catch on `PersistReferences` is intentional. State reshape by `PassNode` is expected behavior. |
| `statement_check_pipeline` registered in two apps | Standalone pipeline in `statement_check/main.py` + inline `SubPipelineNode` in `run_job.py` is the correct dual-registration pattern. |
| `TacticCheckTask` defined inline vs `tactic_check_pipeline` | Inline definition in `ParallelNode` is consistent with how run_job composes branches. |
| `AotInitHandler` `job_id` default `""` | Explicit graceful fallback, not a bug (Issue 4 is the fix). |

---

## Confirmed Non-Issues (Previously Unverified)

| Item | Resolution |
|---|---|
| `AOTStep1Map` needs `parameters`? | **No fix needed.** `PageImage` model already carries `job_id` and `rco_master_id` (set by `InitStep.execute`). Each page dict in `$.aot_prep_output.pages` has them embedded. `AotPageProcessorHandler.on_page` receives a `PageImage` body — adding `parameters` to the MapNode would *break* it. |
| `ConsolidatedOutput.statements` `text` field | **No fix needed.** `ExtractionStep.execute` always produces `{"text": s.text, "superscript": ..., "footnotes": ...}`. `ConsolidationStep` passes these dicts through unchanged. The `text` key is always present. |

---

## Implementation Order

Issues must be fixed in this order (Issue 1 is a prerequisite for testing any subsequent issue):

1. **Issue 1** — `ValidateJob` `result_path` fix (`run_job.py`) — unblocks all downstream testing
2. **Issue 2** — `StatementCheckMap` `parameters` fix (`statement_check.py`) — independent after Issue 1
3. **Issue 4** — `AOTStep0` `parameters` fix (`aot_intake.py`) — independent
4. **Issue 5** — Remove dead `action` key (`run_job.py`) — trivial, can be batched with Issue 1
5. **Issue 3** — `error_message` Cause extraction (`_shared.py`) — independent, verify paths first

Each change must follow: write failing test → make fix → run full test suite → commit.

---

## Verification Steps

After all fixes:
1. Run `workflows/tests/` — all structural pipeline tests must pass
2. Run `src/di-testing/infra/state-machine/tests/test_local_executor.py` — MapNode parameter injection tests
3. Run `apps/pipeline/tests/test_pipeline_build.py` — composition root must still build
4. Run `tests/integration/test_pipeline_composition.py` — SubPipelineNode + MapNode context end-to-end
5. Run `services/job/tests/` — error handling tests
6. Confirm `run_job_pipeline` ASL output (emitted JSON) has `ResultPath: "$.validation"` on `ValidateJob` and correct `Parameters` on `StatementCheckMap`
