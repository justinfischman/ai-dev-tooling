# Monorepo Domain Restructure Plan

## Context

This codebase is greenfield — no one uses it yet. It's being prepared for handoff to a new team. The current flat structure (41 apps + 109 services at the top level) makes it impossible to assign clear ownership or work independently. The goal is to restructure into domain-based maestro projects within a single repo so that:

- Each domain is self-contained with its own apps + services
- CODEOWNERS is one line per domain
- CI runs only affected domain tests
- Developers working on checks never see ingestion code
- Shared packages (rco_*, ABCs, interfaces) are available to all domains
- Core feature packages are installable and require review to change
- Prompts (admin-editable, used across every process) have clear cross-domain access
- `maestro test` works at both domain level and repo level
- The receiving team gets a clean, intuitive structure
- **ZERO tests deleted or broken** — every existing test is preserved

---

## Target Structure

```
di-testing/
├── domains/
│   ├── checks/
│   │   ├── .maestro/                    # Own maestro project
│   │   │   ├── config.yaml
│   │   │   └── registry.yaml
│   │   ├── apps/
│   │   │   ├── statement_check/
│   │   │   ├── tactic_check/
│   │   │   ├── statements/
│   │   │   └── tactics/
│   │   └── services/
│   │       ├── statement/               # Sub-group: statement checks
│   │       │   ├── cfl_check/
│   │       │   ├── reference_check/
│   │       │   ├── label_check/
│   │       │   ├── similarity_check/
│   │       │   ├── mci_check/
│   │       │   ├── tnm_check/
│   │       │   ├── spelling_check/
│   │       │   ├── safety_check/
│   │       │   ├── indication_check/
│   │       │   ├── fair_balance_check/
│   │       │   ├── dosage_check/
│   │       │   ├── limitation_check/
│   │       │   ├── statement_checker/
│   │       │   └── llm_statement_check/
│   │       ├── tactic/                  # Sub-group: tactic checks
│   │       │   ├── tactic_orchestrator/
│   │       │   ├── tactic_extraction/
│   │       │   ├── tactic_evaluation/
│   │       │   ├── tactic_annotation/
│   │       │   ├── tactic_compliance_check/
│   │       │   ├── tcg_similarity_check/
│   │       │   ├── template_compliance_check/
│   │       │   ├── brand_central_tactic_check/
│   │       │   ├── enhanced_reference_tactic_check/
│   │       │   ├── lockup_tactic_check/
│   │       │   ├── product_name_tactic_check/
│   │       │   ├── spelling_grammar_tactic_check/
│   │       │   ├── standard_safety_tactic_check/
│   │       │   └── tactic_result/
│   │       └── shared/                  # Shared within checks domain
│   │           ├── check/
│   │           ├── claim_vector_db/
│   │           ├── reference_vector_db/
│   │           ├── tcg_vector_db/
│   │           └── extraction_strategy/
│   │
│   ├── ingestion/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── afd_ingestion/
│   │   │   ├── reference_ingestion/
│   │   │   ├── ingestion/
│   │   │   └── intake/
│   │   └── services/
│   │       ├── afd_ingestion/
│   │       ├── reference_ingestion/
│   │       ├── source_documents/
│   │       └── prepare_realtime/
│   │
│   ├── aot/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── aot_init/
│   │   │   ├── aot_page_processor/
│   │   │   ├── aot_merge/
│   │   │   ├── aot_extraction/
│   │   │   ├── aot_consolidation/
│   │   │   └── aot_materiality/
│   │   └── services/
│   │       ├── aot_pipeline/
│   │       ├── document_processing/
│   │       └── page_evaluation/
│   │
│   ├── admin/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── admin/
│   │   │   ├── tenant/
│   │   │   └── catalog/
│   │   └── services/
│   │       ├── user/
│   │       ├── role/
│   │       ├── policy/
│   │       ├── organization/
│   │       ├── brand/
│   │       ├── geography/
│   │       ├── indication/
│   │       ├── indication_dynamo/
│   │       ├── master_table/
│   │       ├── system_config/
│   │       ├── llm_config/
│   │       ├── vectordb_config/
│   │       ├── rule/
│   │       ├── data_source/
│   │       ├── product/
│   │       └── auth/
│   │       # NOTE: prompt/ moved to shared/core/ — admin app provides
│   │       # CRUD UI for prompts, but the prompt package itself is shared
│   │       # because prompts span almost every process in the codebase
│   │
│   ├── rco/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   └── (jobs, assets, source_documents — core entity CRUD apps)
│   │   └── services/
│   │       ├── statement/
│   │       ├── statement_result/
│   │       ├── document/
│   │       ├── job/
│   │       ├── reference/
│   │       └── asset/
│   │
│   ├── review/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── review/
│   │   │   └── results/
│   │   └── services/
│   │       ├── comment/
│   │       ├── feedback/
│   │       ├── audit_log/
│   │       └── review_data/
│   │
│   ├── forensic/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── forensic/
│   │   │   ├── forensic_update/
│   │   │   ├── forensic_aggregate/
│   │   │   └── golden_data/
│   │   └── services/
│   │       ├── forensic_evaluation/
│   │       ├── forensic_result/
│   │       ├── golden_data_pipeline/
│   │       ├── golden_doc/
│   │       ├── automated_validation/
│   │       ├── row_validation/
│   │       └── pass_review_calculator/
│   │
│   ├── integrations/
│   │   ├── .maestro/
│   │   ├── apps/
│   │   │   ├── veeva_batch_app/
│   │   │   ├── veeva_documents/
│   │   │   └── integrations/
│   │   └── services/
│   │       ├── veeva/
│   │       ├── veeva_config/
│   │       ├── veeva_batch/
│   │       ├── workfront/
│   │       └── integrations/
│   │
│   └── platform/
│       ├── .maestro/
│       ├── apps/
│       │   ├── rate_limiter/
│       │   ├── rate_limiter_worker/
│       │   ├── observability/
│       │   └── agent_api/
│       └── services/
│           ├── rate_limiter/
│           ├── token_bucket/
│           ├── observability_query/
│           ├── agent_api/
│           ├── reprocessing_share_calculator/
│           └── retry_frequency_calculator/
│
├── shared/                              # Shared packages (NOT a maestro project)
│   │                                    # Two tiers: core (installable, review-gated)
│   │                                    # and types (domain model definitions)
│   ├── core/                            # CORE FEATURE PACKAGES — installable,
│   │   │                                # publishable to private index,
│   │   │                                # require platform review to change
│   │   ├── check_base/                  # Check ABC + base classes
│   │   ├── check_config/               # Check configuration
│   │   ├── check_engine/               # Check execution engine
│   │   ├── vector_db_service_base/     # Vector DB ABC
│   │   ├── resource_files/             # Shared file models (17 app consumers)
│   │   ├── prompt/                     # Prompt models + resolution
│   │   │                               # (admin-editable, spans every process)
│   │   ├── prompt_resolver/            # Prompt resolution logic
│   │   ├── metadata_resolver/          # Metadata resolution
│   │   └── data_resolver/              # Data resolution
│   │
│   └── types/                           # DOMAIN MODEL DEFINITIONS — type contracts
│       ├── rco_statement/               # Statement entity types
│       ├── rco_tactic/                  # Tactic entity types
│       ├── rco_document/                # Document entity types
│       ├── rco_identity/                # Identity types (brand_id, mt_id, etc.)
│       ├── rco_image/                   # Image/bounding box types
│       ├── rco_ingestion/               # Ingestion data types
│       ├── rco_lookup/                  # Lookup reference types
│       ├── rco_materiality/             # Materiality scoring types
│       ├── rco_reference/               # Reference entity types
│       ├── rco_section/                 # Document section types
│       └── rco_check/                   # Check entity types
│
├── dev/                                 # Dev-only tools (NOT a maestro project)
│   └── facade/
│
├── .github/
│   ├── CODEOWNERS
│   └── workflows/
│       ├── deploy.yml                   # Existing — update paths
│       └── ci.yml                       # New — PR test gates
│
├── pyproject.toml                       # Root workspace
├── conftest.py                          # Root test config (update paths)
└── .maestro/                            # Root-level maestro config (deploy orchestration)
```

**Removed from handoff:** hello_world, animals, test_llm, test_vectordb, test_brand_pg, test_v1_services, pipeline

---

## Cross-Domain Communication Model

Services depend on interfaces (ABCs), apps inject implementations.

```
┌─ statement_check APP (composition root) ──────────────────────┐
│                                                               │
│  main.py:                                                     │
│    from cfl_check import CflCheck          # checks domain    │
│    from claim_vector_db import ClaimVectorDb  # checks/shared │
│    from check_engine import CheckEngine    # shared package   │
│    from statement import StatementService  # rco domain       │
│    from brand import BrandService          # admin domain     │
│                                                               │
│    app.provide(CflCheck)                                      │
│    app.provide(ClaimVectorDb)                                 │
│    app.provide(CheckEngine)                                   │
│    app.provide(StatementService)                              │
│    app.provide(BrandService)                                  │
└───────────────────────────────────────────────────────────────┘

CflCheck service:
  __init__(self, vector_repo: VectorRepository, ...)
  ← receives ABC via DI
  ← doesn't know it's ClaimVectorDb
  ← doesn't import anything from admin domain
```

**Rules:**
- Same domain → direct import
- Cross-domain → package dependency in pyproject.toml, wired via DI in the app
- Shared packages → any domain can depend on them freely
- Identity/traceability → rco_identity types carry master_table_id, brand_id etc. through the call chain
- Services NEVER call services from other domains directly. Apps compose.

---

## Root Workspace Configuration

```toml
# pyproject.toml (root)
[tool.uv.workspace]
members = [
    "domains/*/apps/*",
    "domains/*/services/*",
    "domains/*/services/*/*",   # for checks sub-groups
    "shared/core/*",
    "shared/types/*",
    "dev/*",
]
```

### Publishable Core Packages

Packages under `shared/core/` are **publishable** to the private package index. This means:
- They can be consumed as versioned dependencies outside the workspace
- `uv build shared/core/check_base/ --wheel` produces a distributable wheel
- Version bumps to core packages require platform team review
- Domain packages consume them as workspace deps locally, but external consumers pin versions

This is the path to SDK extraction later — if you ever split into multi-repo, `shared/core/` becomes the published SDK without restructuring.

---

## CODEOWNERS

```
# .github/CODEOWNERS

# Global fallback
*                                   @org/team-platform

# Root config (affects all domains)
pyproject.toml                      @org/team-platform
uv.lock                             @org/team-platform
conftest.py                         @org/team-platform
.maestro/                           @org/team-platform
.github/                            @org/team-platform

# Shared core packages — STRICT review required (installable, cross-cutting)
shared/core/                        @org/team-platform @org/team-lead

# Shared type definitions — platform review required
shared/types/                       @org/team-platform

# Domain ownership — one line each
domains/checks/                     @org/team-checks
domains/ingestion/                  @org/team-ingestion
domains/aot/                        @org/team-aot
domains/admin/                      @org/team-admin
domains/rco/                        @org/team-rco
domains/review/                     @org/team-review
domains/forensic/                   @org/team-forensic
domains/integrations/               @org/team-integrations
domains/platform/                   @org/team-platform

# Dev tools
dev/                                @org/team-platform
```

---

## Testing Strategy

### Test Preservation Guarantee

**EVERY existing test file is preserved.** This restructure moves tests alongside their packages — it does not delete, skip, or rewrite any test. The verification at each phase is:

```bash
# Count tests BEFORE the phase
pytest --collect-only -q 2>/dev/null | tail -1  # e.g. "847 tests collected"

# Do the move

# Count tests AFTER the phase — must match
pytest --collect-only -q 2>/dev/null | tail -1  # must still be "847 tests collected"
```

If test count drops after any move, STOP and find the missing tests before proceeding.

### `maestro test` at Every Level

**Domain-level** (developer's daily workflow):
```bash
cd domains/checks
maestro test all              # all apps + services in checks domain
maestro test apps statement_check   # just statement_check app
maestro test services cfl_check     # just cfl_check service
```

**Repo-level** (CI and full validation):
```bash
# From repo root — runs pytest across everything
pytest -q --tb=short

# Or iterate all domains
for domain in domains/*/; do
    (cd "$domain" && maestro test all)
done
```

**Shared package tests** (no maestro project — use pytest directly):
```bash
pytest shared/core/*/tests/ shared/types/*/tests/ -q --tb=short
```

Each domain's `.maestro/registry.yaml` lists its apps and services, so `maestro test` knows what to find. The root `conftest.py` adds all domain paths to `sys.path` so cross-domain imports resolve during test runs.

### Updated `conftest.py` (root)

The root conftest.py glob patterns must be updated to match the new directory structure:

```python
# Shared packages
for _src in _root.glob("shared/core/*/src"):
    ...
for _src in _root.glob("shared/types/*/src"):
    ...

# Domain services (including sub-groups like checks/services/statement/*)
for _src in _root.glob("domains/*/services/*/src"):
    ...
for _src in _root.glob("domains/*/services/*/*/src"):
    ...

# Domain apps
for _app_dir in _root.glob("domains/*/apps/*/"):
    ...

# Framework/infra packages (unchanged)
for _src in _root.glob("src/di-testing/infra/*/src"):
    ...
for _src in _root.glob("src/di-testing/framework/*/src"):
    ...
```

---

## CI Workflow (`.github/workflows/ci.yml`)

**Trigger:** Pull requests to main/dev

**Jobs:**

1. **detect-changes** — git diff to identify which domains have changes
   - Change in `domains/checks/` → run checks domain tests
   - Change in `shared/` → run ALL domain tests
   - Change in `pyproject.toml` or `uv.lock` → run ALL domain tests
   - Output: list of affected domains

2. **test-domain** (matrix over affected domains) — for each affected domain:
   ```bash
   cd domains/$DOMAIN && maestro test all
   ```
   Uses `maestro test` which reads the domain's `.maestro/registry.yaml` to find all apps/services and runs their tests.

3. **test-shared** (only if shared/ changed) — run tests for shared packages:
   ```bash
   pytest shared/core/*/tests/ shared/types/*/tests/ -q --tb=short
   ```

4. **ci-gate** (always runs) — aggregates all matrix results into one required status check

**Branch protection:**
- Require PR before merging
- Require review from CODEOWNERS
- Require `CI Gate` status check to pass
- Dismiss stale approvals on new commits

---

## Implementation Phases

**CRITICAL: Test count baseline.** Before ANY move, record the total test count:
```bash
pytest --collect-only -q 2>/dev/null | tail -1
```
This number must be preserved after every single phase. If it drops, stop and find the missing tests.

### Phase 0: Baseline
1. Record total test count: `pytest --collect-only -q 2>/dev/null | tail -1`
2. Record all test file paths: `find . -name "test_*.py" -o -name "*_test.py" | sort > /tmp/test_baseline.txt`
3. Run full test suite, record pass count
4. These numbers are the contract — they must hold after every phase

### Phase 1: Create directory structure (no code moves yet)
1. Create `domains/` with all 9 domain subdirectories
2. Create `shared/core/` and `shared/types/` directories
3. Create `dev/` directory
4. Create `.maestro/` in each domain (registry.yaml, config.yaml)
5. Verify: `pytest --collect-only` count unchanged
6. Commit: `chore(structure): create domain directory skeleton`

### Phase 2: Move shared packages
1. Move all `rco_*` from `services/` to `shared/types/`
2. Move `check_base`, `check_config`, `check_engine`, `vector_db_service_base` to `shared/core/`
3. Move `resource_files` to `shared/core/`
4. Move `prompt`, `prompt_resolver`, `metadata_resolver`, `data_resolver` to `shared/core/`
5. Update root `pyproject.toml` workspace members
6. Update `conftest.py` globs for new paths
7. `uv sync --all-packages` — verify resolution works
8. Verify: test count unchanged, full suite passes
9. Commit: `refactor(shared): move shared packages to shared/core and shared/types`

### Phase 3: Move domain — pilot with one domain (checks)
1. Move check apps into `domains/checks/apps/`
2. Move statement check services into `domains/checks/services/statement/`
3. Move tactic check services into `domains/checks/services/tactic/`
4. Move `check`, `claim_vector_db`, `reference_vector_db`, `tcg_vector_db`, `extraction_strategy` into `domains/checks/services/shared/`
5. Create `domains/checks/.maestro/registry.yaml` with all moved apps/services
6. Update root workspace members
7. `uv sync --all-packages`
8. Run: `cd domains/checks && maestro test all` — verify it finds and runs domain tests
9. Verify: test count unchanged, full suite passes
10. Commit: `refactor(checks): move checks domain apps and services`

### Phase 4: Move remaining domains (one at a time)
Apply same pattern as Phase 3 for each domain in order:
1. ingestion
2. aot
3. admin (NOTE: `prompt` is already in shared/core — admin app still imports it as a dependency for CRUD UI)
4. rco
5. review
6. forensic
7. integrations
8. platform

Each domain:
- Move apps + services → update workspace → `uv sync`
- Create `.maestro/registry.yaml`
- `cd domains/$DOMAIN && maestro test all` — verify domain tests work
- `pytest --collect-only` — verify test count unchanged
- Full suite passes
- Commit with scoped message: `refactor($DOMAIN): move $DOMAIN domain apps and services`

### Phase 5: Move facade to dev/, remove test apps
1. Move `facade` to `dev/facade/`
2. Delete: hello_world, animals, test_llm, test_vectordb, test_brand_pg, test_v1_services, pipeline
3. Update root workspace, remove deleted entries from any registry
4. Note: test count WILL drop here (test app tests removed) — this is the ONE allowed exception
5. Record new baseline test count
6. Full suite passes on remaining tests
7. Commit: `chore(cleanup): move facade to dev, remove example/test apps`

### Phase 6: Verify `maestro test` at all levels
1. From each domain: `cd domains/$DOMAIN && maestro test all` — passes
2. From root: `pytest -q --tb=short` — passes, count matches post-Phase-5 baseline
3. Shared packages: `pytest shared/core/*/tests/ shared/types/*/tests/` — passes
4. Compare test file paths: `find . -name "test_*.py" -o -name "*_test.py" | sort` vs baseline (minus deleted test app tests)
5. Commit only if all verification passes

### Phase 7: Add CODEOWNERS
1. Create `.github/CODEOWNERS` with the structure above
2. Use placeholder team names initially
3. Commit: `chore(governance): add CODEOWNERS with domain ownership`

### Phase 8: Add CI workflow
1. Create `.github/workflows/ci.yml`
2. Update `.github/workflows/deploy.yml` to find apps in new paths
3. Run observation mode for a few PRs
4. Enable as required status check in branch protection
5. Commit: `ci: add domain-scoped PR test workflow`

### Phase 9: Configure branch protection (manual, GitHub UI)
1. Enable "Require PR before merging" on main and dev
2. Enable "Require review from Code Owners"
3. Add `CI Gate` as required status check
4. Enable "Dismiss stale approvals on new commits"

---

## Prompts: Cross-Domain Access Pattern

Prompts are admin-editable and span almost every process. The `prompt` and `prompt_resolver` packages live in `shared/core/` because:

1. **Admin domain** provides CRUD UI for prompts (admin app imports `prompt` as a dependency)
2. **Checks domain** reads prompts to drive check execution (imports `prompt_resolver`)
3. **AOT domain** reads prompts for extraction/consolidation (imports `prompt_resolver`)
4. **Ingestion domain** reads prompts for processing (imports `prompt_resolver`)

The `prompt` package itself is a shared core dependency. Admin writes to it, everyone reads from it. No domain "owns" prompts — the shared/core layer does, with strict review gates.

```
Admin app (CRUD)           Check services (read)         AOT services (read)
    │                           │                              │
    └──── all import ───────────┴──────────────────────────────┘
                    │
           shared/core/prompt/           ← the package
           shared/core/prompt_resolver/  ← resolution logic
```

---

## Verification

**After each phase:**
- `uv sync --all-packages` succeeds
- `pytest --collect-only -q` test count matches baseline (or justified delta for Phase 5)
- `pytest -q --tb=short` passes — all tests green
- `maestro test all` works from within each completed domain

**After full restructure:**
- `cd domains/checks && maestro test all` — runs only checks tests
- `cd domains/ingestion && maestro test all` — runs only ingestion tests
- (repeat for every domain)
- `pytest` from root — runs ALL tests, count matches post-Phase-5 baseline
- `pytest shared/core/*/tests/ shared/types/*/tests/` — shared package tests pass
- Open a test PR touching `domains/checks/services/statement/cfl_check/` — verify only checks CI runs and CODEOWNERS requests `@org/team-checks`
- Open a test PR touching `shared/core/check_base/` — verify ALL domain CIs run and CODEOWNERS requests `@org/team-platform @org/team-lead`
- Open a test PR touching `shared/types/rco_statement/` — verify ALL domain CIs run
- Run `maestro deploy detect-changes` — verify affected app detection works with new paths
- Run the AOT pipeline end-to-end locally — verify Step Functions orchestration still chains the 6 stage apps correctly
- Diff test file list against Phase 0 baseline — every test accounted for (moved, not deleted)

---

## Key Files to Modify

- `pyproject.toml` (root) — update workspace members to `domains/*/apps/*`, `domains/*/services/*`, `domains/*/services/*/*`, `shared/core/*`, `shared/types/*`, `dev/*`
- `conftest.py` (root) — update glob patterns for new paths (`domains/*/services/*/src`, `domains/*/services/*/*/src`, `domains/*/apps/*/`, `shared/core/*/src`, `shared/types/*/src`)
- `.github/workflows/deploy.yml` — update app discovery to iterate across domain registries
- Every `apps/*/pyproject.toml` — no import path changes needed (packages are resolved by name, not path), but `[tool.uv.sources]` workspace entries still work
- Every `services/*/pyproject.toml` — same as above
- `.maestro/registry.yaml` (root) — update or split into per-domain registries
- Each `domains/*/.maestro/registry.yaml` — new files listing domain apps/services

## Note on What Does NOT Change

The restructure is **purely organizational** — moving directories, updating workspace configs, creating registries. The following do NOT change:

- **Python import paths** — `from cfl_check import CflCheck` still works because uv resolves by package name, not directory path
- **Package names in pyproject.toml** — `name = "cfl_check"` stays the same
- **DI wiring in apps** — `app.provide(CflCheck)` is unchanged
- **Test code** — tests import by package name, which doesn't change
- **Deploy infrastructure** — CloudFormation, Dockerfiles, Step Functions definitions are path-independent (they reference app names from registry)
