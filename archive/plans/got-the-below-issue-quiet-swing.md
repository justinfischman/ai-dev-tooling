# Fix: 7 Missing Imports in `apps/pipeline/_registrations.py`

## Context

Commit `52287ce63` ("fix(pipeline): correct summary count + add 7 missing tactic result repos") added 7 new `*TacticResultRepo` classes to the `RESULT_REPOS` tuple (lines 158–180) but did not add them to the `from tactic_result import (...)` statement (lines 111–120). This causes a `NameError` at module load time whenever the `pipeline` app starts.

## Root Cause

**File:** `apps/pipeline/_registrations.py`

The `RESULT_REPOS` tuple references these 7 names (lines 173–179) that are never imported:
- `FairBalanceTacticResultRepo`
- `TacticComplianceTacticResultRepo`
- `TcgSimilarityTacticResultRepo`
- `TemplateComplianceTacticResultRepo`
- `IndicationTacticResultRepo`
- `DosageTacticResultRepo`
- `LimitationTacticResultRepo`

All 7 are exported from `services/tactic_result/src/tactic_result/__init__.py` — the same package already imported in the file.

## Fix

**Single file change:** `apps/pipeline/_registrations.py`, lines 111–120.

Expand the existing `from tactic_result import (...)` block to include all 7 missing names:

```python
# Before (lines 111–120):
from tactic_result import (
    BrandCentralTacticResultRepo,
    EnhancedReferenceTacticResultRepo,
    LockupTacticResultRepo,
    ProductNameTacticResultRepo,
    SpellingGrammarTacticResultRepo,
    StandardSafetyTacticResultRepo,
    TacticResultReferenceRepo,
    TacticResultService,
)

# After:
from tactic_result import (
    BrandCentralTacticResultRepo,
    DosageTacticResultRepo,
    EnhancedReferenceTacticResultRepo,
    FairBalanceTacticResultRepo,
    IndicationTacticResultRepo,
    LimitationTacticResultRepo,
    LockupTacticResultRepo,
    ProductNameTacticResultRepo,
    SpellingGrammarTacticResultRepo,
    StandardSafetyTacticResultRepo,
    TacticComplianceTacticResultRepo,
    TacticResultReferenceRepo,
    TacticResultService,
    TcgSimilarityTacticResultRepo,
    TemplateComplianceTacticResultRepo,
)
```

No other files need to change. `tactic_result` is already declared as a dependency in `apps/pipeline/pyproject.toml`.

## Verification

After applying the fix:
```bash
maestro pipeline run --app pipeline --pipeline run_job \
  --payload '{"job_id":"08b1e846-4213-4e46-b614-5eb932abff49","rco_master_id":"aded14a6-072a-44bb-9223-4ac2d43902a7","aot_request":{"rco_master_id":"aded14a6-072a-44bb-9223-4ac2d43902a7","id":"08b1e846-4213-4e46-b614-5eb932abff49","tactic_type":"email","audience":"hcp"}}' \
  --env local --output-json results.json
```
The `NameError` should not appear and the pipeline should execute.
