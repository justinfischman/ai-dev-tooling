# Plan: Audit & Update transform-apps Status Markers

## Context
The `transform-apps/` directory contains 13 audit/planning documents that track the migration from the Transform system to di-testing. These files have recommendations but no consistent status markers. The user wants each file updated with accurate DONE / IN-PROGRESS / NOT-STARTED markers based on actual code inspection.

Three parallel Explore agents confirmed the following code state as of this session.

---

## Key Code Findings (Verified Against Source)

### Confirmed DONE (new since last session):
- `TacticCheckV1Service[T]` — `services/check_base/src/check_base/v1_service.py` — full Generic[T] base with ClassVar, `get_for_tactic()`, `get_count_for_tactic()`
- `LlmStatementCheckService` — `services/llm_statement_check/src/llm_statement_check/service.py` — full abstract base with `@observable`, `@metered`, `@auditable`, `traced_gather` concurrency, `__init_subclass__` validation
- `SpellingCheckService`, `DosageCheckService`, `LimitationCheckService` — all registered in `apps/tactic_check/main.py` (lines 63–65 imports, 138–140 registration)
- `TacticCheckOrchestratorService` — auto-discovery path works via `on_register()` / `_run_discovered_checks()`
- `ForensicEvaluationService` — uses `traced_gather()` for both page-level and evaluator-level concurrency
- `_extract_text()` — centralized in `services/forensic_evaluation/src/forensic_evaluation/_utils.py`; NOT duplicated
- `JobQueueCronHandler`, `JobCompletionHandler` — both registered in `apps/jobs/main.py`
- `UserSessionAuditHandler` — registered in `apps/observability/main.py`
- All calculator services (`PassReviewCalculator`, `RetryFrequencyCalculator`, `ReprocessingShareCalculator`) — have `@observable` + `ObservableMixin`
- `MetricCalculatorsHandler` — has `@observable` + `ObservableMixin`, all 3 calculators wired
- Private module imports (`core.observability._observable`) — NOT a violation; symbols are re-exported publicly in `core/observability/__init__.py`
- Logger violations — NONE; all services/apps use `MaestroLogger.get_logger`
- `asyncio.run()` in function_handler.py — intentional Lambda warm-container reuse pattern (documented); NOT a violation
- `ReviewDataService._build_review_data` — FULLY IMPLEMENTED (not a stub); pages, presigned URLs, category counts all assembled

### Confirmed IN-PROGRESS:
- `DosageCheckService` — has `@observable`/`@metered`/`@auditable` on `run_check()` but **does NOT inherit from `LlmStatementCheckService`**; duplicates ~120 lines of logic; `execute()` missing `@auditable`
- `LimitationCheckService` — same state as DosageCheckService
- Forensic evaluators — 10/11 have `@metered`; NONE have `@observable` or `capture_token_usage`; `precision_recall.py` missing `@metered`
- `StepFunctionsGateway` / `LambdaGateway` — have `@observable` + `@auditable` but boto3 errors NOT wrapped in `ResourceOperationError`
- Orchestrator dual dispatch paths — BOTH exist; 6 checks still in static path; auto-discover path exists but needs migration of those 6
- `PromptResolver._find_db_prompt()` — stub returning `None`; prompts fall back to Python constants
- Module-level `_logger` in ObservableMixin classes — calculator services (and likely others) use `_logger` at module level; should use `self._logger` from `ObservableMixin` for proper tracing
- `F1ScoreEvaluator` — inlines TP/FP/FN matching instead of calling `_compute_precision_recall()` helper from precision_recall.py

### Confirmed NOT STARTED / STILL MISSING:
- Calculator services NOT registered in `apps/observability/main.py` (only `MetricCalculatorsHandler` is registered, which already wraps them — may be intentional)
- `capture_token_usage` on LLM evaluators
- `ResourceOperationError` wrapping in StepFunctionsGateway / LambdaGateway
- `VeevaBatchHandler` calls `fetch()` not `run_batch()` (per 05 doc, `run_batch()` is the correct name)
- `ragas_faithfulness`, `ragas_relevance`, `deep_eval_correctness` — structural stubs only (require external packages)
- `precision_recall.py` missing `@metered` decorator
- AOT pipeline steps 2 (MaterialityStep) and 3 (ConsolidationStep) — stubs
- Most of the large feature gaps in 01, 02, 03, 06, 07, 09 remain unimplemented

---

## Implementation Plan: File-by-File Status Updates

For each file, add clear status markers. Convention to use:
- `> ✅ **DONE**` — fully implemented and verified
- `> 🔄 **IN PROGRESS** — Done: X. Remaining: Y`  
- `> ❌ **NOT STARTED**` — no implementation
- `> ⚠️ **RESOLVED / NOT A VIOLATION**` — was flagged, actually compliant

### File Update Plan:

**11-oop-audit.md**
- Refactoring #1 (TacticCheckV1Service): ✅ DONE
- Refactoring #2 (LLM evaluators _evaluate_with_llm): ❌ NOT DONE — `ForensicEvaluator` base has no `LlmBasedEvaluator`; no Template Method; each evaluator implements LLM calls directly; `_extract_text()` IS centralized (partial progress)
- Refactoring #3 (Dosage+Limitation → LlmStatementCheckService): 🔄 IN PROGRESS — base class fully implemented; DosageCheckService and LimitationCheckService NOT migrated (duplicate ~120 lines)
- Refactoring #4 (Module-level `_logger`): 🔄 IN PROGRESS — calculator services have both module-level `_logger` AND `ObservableMixin`; should use only `self._logger`
- Refactoring #5 (Hardcoded prompts → PromptResolver): 🔄 IN PROGRESS — `PromptResolver` exists but `_find_db_prompt()` is stub returning None; still falls back to Python constants
- Refactoring #6 (AOT hardcoded paths): ❌ NOT STARTED
- Refactoring #7 (Orchestrator single dispatch): 🔄 IN PROGRESS — auto-discover path exists; 6 checks still hard-wired in static path
- Refactoring #8 (F1Score/PrecisionRecall): 🔄 IN PROGRESS — `_compute_precision_recall()` helper exists in precision_recall.py but `F1ScoreEvaluator` inlines duplicate logic

**12-best-practices.md**
- Private imports (#1): ⚠️ RESOLVED — NOT a violation; `__init__.py` re-exports all symbols publicly
- Async asyncio.run (#2): ⚠️ RESOLVED — NOT a violation; documented Lambda warm-container pattern
- Sync I/O in async (#3): ❌ still open (not verified)
- Silent errors (#4): 🔄 PARTIAL — worst offenders: `statement/handler.py` and `review_data/service.py` swallow job failures silently with no log; `golden_doc` logs vague warning only
- `# type: ignore` (#5): 🔄 IN PROGRESS — 14 non-test instances remain (mostly Pydantic field issues in schemas; 3 forensic evaluator stubs)
- Missing return types (#6): 🔄 IN PROGRESS — calculator services resolved; others remain
- Logger violations (#7): ✅ RESOLVED — no violations found anywhere

**08-metrics-and-audit.md**
- PassReviewCalculator: ✅ DONE (implemented + wired in MetricCalculatorsHandler)
- RetryFrequencyCalculator: ✅ DONE (same)
- ReprocessingShareCalculator: ✅ DONE (same)
- MetricCalculatorsHandler: ✅ DONE (registered, @observable, ObservableMixin)
- UserSessionAuditHandler: ✅ DONE (registered in observability app)
- Calculators missing `aggregated_metrics` output: ❌ NOT STARTED
- CORS + IP extraction + EMF on UserSessionAuditHandler: ❌ NOT STARTED

**09-forensic.md**
- 8 evaluators: ✅ DONE (implemented)
- 3 stubs (ragas/deepeval): 🔄 STRUCTURAL STUBS — requires external packages
- `_extract_text()` centralized: ✅ DONE
- `@metered` on evaluators: ✅ DONE (10/11; precision_recall missing)
- `@observable` / `capture_token_usage`: ❌ NOT STARTED
- ForensicEvaluationService concurrency: ✅ DONE (traced_gather for pages + evaluators)

**03-tactic-checks.md**
- SpellingCheckService wiring: ✅ DONE (registered in tactic_check app)
- DosageCheckService wiring: ✅ DONE (registered); invoke_structured bug: ✅ FIXED; @auditable on run_check: ✅ DONE; full golden doc + LlmStatementCheckService base: ❌ NOT DONE
- LimitationCheckService: same as Dosage
- Other checks (ISI, GSS, Product Name, etc.): still partial/not started per earlier status

**04-jobs-and-orchestration.md**
- JobQueueCronHandler registered: ✅ DONE
- JobCompletionHandler registered: ✅ DONE
- Per-pipeline routing, page manifest logic: still needs implementation

**05-ingestion-and-integration.md**
- VeevaBatchHandler: 🔄 IN PROGRESS — registered/implemented but calls `fetch()` not `run_batch()`
- ReferenceIngestionService: ✅ DONE
- S3IngestionHandler: ❌ NOT CREATED

**07-data-and-crud.md**
- ReviewDataService._build_review_data: ✅ DONE (fully implemented with pages, presigned URLs, category counts)
- Pagination, bounding box scaling, golden data URLs: still gaps

**10-final-report.md**
- Add new DONE items: TacticCheckV1Service, LlmStatementCheckService base, calculator @observable wiring, tactic_check app wiring
- Update status on remaining gaps

**_core_integration_findings.md**
- Update observability gaps to reflect new status (MetricCalculatorsHandler DONE, UserSessionAudit DONE)
- Note: DosageCheckService/LimitationCheckService still not using `LlmStatementCheckService` base

**01-aot-pipeline.md**: Add ❌ NOT STARTED to each Step 2 and Step 3 section (already implied but now confirmed)
**02-statement-checks.md**: Status already exists; confirm PromptResolver `_find_db_prompt()` is still stub
**06-apis-and-auth.md**: RateLimiter still missing; confirm status of UserStatusMiddleware
**00-summary.md**: No changes (reference table only)

---

## Approach

1. Read each file before editing (required by tool)
2. Add status markers at the top of each recommendation section — do NOT rewrite the content
3. Focus on accurate, honest status — if something is "done architecturally but logic missing", call it IN PROGRESS
4. Add any missing open tasks as clear `> ❌ NOT STARTED` items

## Verification
- No tests to run (documentation-only changes)
- After updates, verify that 11-oop-audit.md correctly identifies DosageCheckService/LimitationCheckService as the next highest-priority refactoring task
