# AOT Pipeline Steps 4–6 Implementation Plan

## Context

The AOT (Analysis of Tactic) pipeline has 6 steps. Steps 1–3 (`InitStep`, `PageProcessorStep`, `MergeStep`) are fully implemented. Steps 4–6 (`ExtractionStep`, `ConsolidationStep`, `MaterialityStep`) are stubs that return placeholder file paths with no logic.

After re-auditing the codebase, **Job, ReviewData, and Rate Limiter are already fully implemented** — no changes needed there. The only remaining business logic gap is these 3 AOT steps.

---

## Implementation Plan

### File: `services/aot_pipeline/src/aot_pipeline/steps.py`

All three steps live in this one file. They follow the same pattern: `PipelineStep[TIn, TOut]` + `Service` + `ObservableMixin`, with `provide()` for DI.

---

### Step 4 — `ExtractionStep`

**Purpose:** LLM-based extraction of structured statements and references from the merged document text.

**New dependency to add:**
```python
llm = provide(LlmAccess)  # already imported in resources.py
```

**Private schema (file-local, not exported):**
```python
class _ExtractedContent(BaseModel):
    statements: list[str] = Field(default_factory=list)
    references: list[str] = Field(default_factory=list)
```

**Implementation:**
```python
async def execute(self, input_data: MergedDocument) -> ExtractionResult:
    self._logger.info("AOT Extraction: processing %s", input_data.file_path)
    llm_resource = self.llm().resource()
    prompt = _EXTRACTION_PROMPT_TEMPLATE.format(text=input_data.merged_text)
    extracted = (await llm_resource.invoke_structured(prompt, _ExtractedContent)).content
    return ExtractionResult(
        file_path=f"extraction/{input_data.file_path}",
        extracted_statements=[{"text": s} for s in extracted.statements],
        references=[{"text": r} for r in extracted.references],
        extraction_metadata={"page_count": input_data.page_count},
    )
```

**Prompt template (module-level constant):**
```python
_EXTRACTION_PROMPT_TEMPLATE = """\
You are extracting structured content from a pharmaceutical marketing document.

Document text:
{text}

Extract:
1. All factual claims or statements (drug claims, efficacy data, safety statements)
2. All references cited (journal articles, studies, regulatory references)

Return JSON: {{"statements": ["<statement text>", ...], "references": ["<reference text>", ...]}}
"""
```

---

### Step 5 — `ConsolidationStep`

**Purpose:** Deduplicate and consolidate extracted statements and references. Group statements by section using the `ExtractionResult.extraction_metadata` page context. No LLM needed — pure consolidation logic.

**Implementation:**
```python
async def execute(self, input_data: ExtractionResult) -> ConsolidatedOutput:
    self._logger.info("AOT Consolidation: processing %s", input_data.file_path)
    seen: set[str] = set()
    unique_statements: list[dict[str, object]] = []
    for stmt in input_data.extracted_statements:
        text = str(stmt.get("text", "")).strip().lower()
        if text and text not in seen:
            seen.add(text)
            unique_statements.append(stmt)
    seen_refs: set[str] = set()
    unique_refs: list[dict[str, object]] = []
    for ref in input_data.references:
        text = str(ref.get("text", "")).strip().lower()
        if text and text not in seen_refs:
            seen_refs.add(text)
            unique_refs.append(ref)
    return ConsolidatedOutput(
        file_path=f"consolidation/{input_data.file_path}",
        statements=unique_statements,
        references=unique_refs,
        sections=[],
    )
```

No new `provide()` needed — step already has `extraction_repo` and `consolidated_repo`.

---

### Step 6 — `MaterialityStep`

**Purpose:** Row-by-row LLM classification of each consolidated statement as material or not. Batch statements with `asyncio.gather()` for parallelism.

**New dependency to add:**
```python
llm = provide(LlmAccess)
```

**Private schemas:**
```python
class _MaterialityVerdict(BaseModel):
    is_material: bool = Field(default=False)
    category: str = Field(default="")
    reasoning: str = Field(default="")
```

**Prompt:**
```python
_MATERIALITY_PROMPT_TEMPLATE = """\
You are classifying pharmaceutical marketing statements by regulatory materiality.

Statement: "{statement}"

Is this statement materially significant from a regulatory perspective?
Materially significant = drug claims, efficacy/safety data, required disclosures, comparative claims.
Not material = generic marketing language, boilerplate, non-specific branding.

Return JSON: {{"is_material": <bool>, "category": "<claim_type>", "reasoning": "<str>"}}
"""
```

**Implementation (concurrent per statement):**
```python
async def execute(self, input_data: ConsolidatedOutput) -> MaterialityResult:
    self._logger.info(
        "AOT Materiality: classifying %d statements", len(input_data.statements)
    )
    llm_resource = self.llm().resource()

    async def _classify(stmt: dict[str, object]) -> dict[str, object]:
        text = str(stmt.get("text", ""))
        prompt = _MATERIALITY_PROMPT_TEMPLATE.format(statement=text)
        verdict = (
            await llm_resource.invoke_structured(prompt, _MaterialityVerdict)
        ).content
        return {
            "text": text,
            "is_material": verdict.is_material,
            "category": verdict.category,
            "reasoning": verdict.reasoning,
        }

    classifications = list(
        await asyncio.gather(*[_classify(s) for s in input_data.statements])
    )
    material_count = sum(1 for c in classifications if c.get("is_material"))
    total = len(classifications)
    return MaterialityResult(
        file_path=f"materiality/{input_data.file_path}",
        classifications=classifications,
        materiality_scores={
            "materiality_rate": material_count / total if total > 0 else 0.0,
        },
    )
```

---

## TDD Approach

Per project rules, write failing tests first. New test file:

**`services/aot_pipeline/tests/test_extraction_step.py`**
- `test_extraction_step_returns_statements_and_references` — mock LLM returns `_ExtractedContent`-shaped JSON, assert `result.extracted_statements` and `result.references` are populated
- `test_extraction_step_propagates_page_count_to_metadata`
- `test_extraction_step_handles_empty_llm_response`

**`services/aot_pipeline/tests/test_consolidation_step.py`**
- `test_consolidation_step_deduplicates_statements`
- `test_consolidation_step_deduplicates_references`
- `test_consolidation_step_handles_empty_input`

**`services/aot_pipeline/tests/test_materiality_step.py`**
- `test_materiality_step_classifies_all_statements` — mock LLM, assert classifications list length matches input
- `test_materiality_step_computes_materiality_rate`
- `test_materiality_step_handles_empty_statements`

---

## Critical Files

| File | Change |
|------|--------|
| `services/aot_pipeline/src/aot_pipeline/steps.py` | Implement 3 stub steps; add `llm = provide(LlmAccess)` to ExtractionStep and MaterialityStep; add private schemas and prompt templates |
| `services/aot_pipeline/tests/test_extraction_step.py` | New — TDD tests (write first) |
| `services/aot_pipeline/tests/test_consolidation_step.py` | New — TDD tests (write first) |
| `services/aot_pipeline/tests/test_materiality_step.py` | New — TDD tests (write first) |

No changes to handlers, apps, repos, or other services — they're all already wired.

---

## Implementation Order

1. Write all 3 test files (all failing)
2. Implement `ExtractionStep` → run extraction tests (green)
3. Implement `ConsolidationStep` → run consolidation tests (green)
4. Implement `MaterialityStep` → run materiality tests (green)
5. Run full `aot_pipeline` test suite to confirm no regressions
6. Commit: `feat(aot_pipeline): implement extraction, consolidation, materiality steps`

---

## Verification

```bash
cd services/aot_pipeline && uv run pytest tests/ -v
```

Check:
- All new tests pass
- Steps 1–3 tests still pass
- No `# type: ignore` added
- `mypy --strict` on `steps.py` passes
