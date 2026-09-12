# Plan: Create `_guides/features/` Context Files

## Context

The current `_guides/` has 4 top-level devlang files (project, architecture, standards, infra) that
describe the system's structure and rules. What's missing is a layer that answers **what this
system actually does, why things work the way they do, and where to find/update specific things.**

Today a new conversation must reconstruct domain knowledge from scattered task files, git history,
and source code. These feature files are meant to be **authoritative context** — not implementation
plans, but standing facts about how the system works — so future conversations start with a complete
picture.

Scope: "feature" here means any significant domain capability, architectural pattern, or design
decision worth documenting. Not every DEVLANG `<feature>` tag; not just in-progress work.
We're capturing the full knowledge base: complete things, in-progress things, and key design
decisions with their rationale.

---

## Proposed Structure

```
_guides/
├── project.devlang            # existing — unchanged
├── architecture.devlang       # existing — unchanged
├── standards.devlang          # existing — unchanged
├── infra.devlang              # existing — unchanged
├── fix-test-failures.devlang  # existing — unchanged
│
├── features/                  # NEW — 8 files
│   ├── domain-model.devlang
│   ├── check-framework.devlang
│   ├── compliance-checks.devlang
│   ├── ingestion-pipeline.devlang
│   ├── vector-search.devlang
│   ├── service-and-handler-pattern.devlang
│   ├── api-surface.devlang
│   └── v2-architecture.devlang
│
├── migrations/                # NEW — 1 file
│   └── maestro-package-rename.devlang
│
└── tasks/                     # existing — unchanged
    └── 2026-04-*.devlang
```

CLAUDE.md update: add both new paths to the "load all when processing project context" instruction.

---

## Files to Create

### 1. `features/domain-model.devlang`
**What it covers:** The RCO entity hierarchy — the core "things" in the system.

**Contents:**
- **Tactic** — a whole marketing document (PDF, AFD, golden); root of everything
  - `rco_tactic.Tactic[TStatement]` ABC — has file_path, rco_context, extract_statements()
  - Subtypes: DraftTacticItem (in-review PDF), AfdTacticItem (approved source), GoldenDoc
  - `tactic_type`: "pdf" | "afd" | "golden" | "email" | "slide_deck"
  - `tactic_audience`: "hcp" | "dtc" | "patient" | "caregiver"
  - Where: `rco_core/rco_tactic/`, concrete models in `services/asset/src/asset/models.py`

- **Statement** — an individual marketing claim extracted from a tactic
  - `rco_statement.Statement` ABC → TextStatement → DraftStatement (concrete)
  - Always has: bounding_box (position on page), page_number, superscript (reference markers)
  - Why superscripts matter: they link statements to the references that support them
  - `FigureStatement` for chart/image claims (has get_figure() → FileItem)
  - Where: `rco_core/rco_statement/`, extraction via AOTPipeline

- **Reference** — scientific evidence cited in a tactic
  - `rco_reference.Reference` ABC — has superscript (e.g. "1", "[2a]"), title
  - `Citation` links a statement to a reference (both have BoundingBox for visual location)
  - `CitationBearingDocument` mixin — lazy-cached citation extraction
  - Where: `rco_core/rco_reference/`, stored in reference_vector_db

- **Image** — domain primitive (NOT a file type)
  - `rco_image.Image` — width, height, optional bytes
  - Why separate from FileItem: Image is domain data; FileItem is storage. `Image.get_bytes()`
    is called at the last moment before LLM base64 encode — not exposed in check signatures
  - `HasImage[TImage]` Protocol for tacticsimage/statements with visual content

- **RcoContext** — immutable scope tuple (identity context)
  - Fields: rco_master_id, brand_id, indication_id, organization_id, geography_id,
    audience, tactic_type
  - Annotates every domain object; partial implementations allowed (HasBrandId, etc.)
  - Where: `rco_core/rco_identity/`

- **BoundingBox** — page geometry primitive
  - Origin + size model: x, y, width, height (not x1,y1,x2,y2)
  - Re-exported from doc_reader, lives in `rco_core/rco_document/geometry.py`
  - from_xy_coords() and to_xy_coords() conversion helpers

- **Key design decision — rco_core is generic:**
  No hardcoded pharmaceutical strings in ABCs or Protocols. rco_core should work for
  any compliance domain. Concrete pharma strings belong in service implementations only.

---

### 2. `features/check-framework.devlang`
**What it covers:** How the check system is designed and how to add new checks.

**Contents:**
- **Check[TCheckable] ABC** (`check_base/src/check_base/base.py`)
  - `check_id: ClassVar[str]` — unique identifier (lowercase underscore, e.g. "similarity")
  - `data_requirements: ClassVar[Sequence[CheckDataRequirement]] = ()` — what data check needs
  - `execute(target, data: CheckInput) -> CheckResult` — pure logic, no data fetching

- **Why data_requirements is a ClassVar:**
  DataResolver reads requirements BEFORE execute() is called. Check declares "I need vector
  search results for X" — the service layer resolves them, builds CheckInput, then calls
  execute(). This enables: (1) multiple LLM prompts per check (all data pre-fetched),
  (2) CheckStepEngine to run checks without code changes via DB config.

- **CheckDataRequirement types** (in `check_base/src/check_base/requirements.py`):
  - `VectorSearchRequirement` — semantic search on one of 3 OpenSearch indexes
  - `CascadeSearchRequirement` — hierarchical search with early termination on match
  - `ContextFieldRequirement` — extract fields from CheckContext.metadata
  - `GoldenDocRequirement` — compare against baseline golden document
  - `PageImageRequirement` — render page images for visual checks
  - `RuleTableRequirement` — query runtime rule tables from config
  - `PromptRequirement` — resolve prompt template at runtime

- **CheckInput / CheckResult** — the check's input and output contract
  - `CheckInput.context: CheckContext` — the thing being checked
  - `CheckInput.resolved: dict[str, object]` — keyed by requirement name
  - `CheckResult.status: Literal["pass","fail","error","skipped"]`
  - `CheckResult.is_compliant: bool`, `reasoning: str`, `confidence: float`

- **Dual-path execution** — all checks implement BOTH:
  1. `execute(context, data: CheckInput) -> CheckResult` — declarative, engine-ready
  2. `run_check(statement, **kwargs) -> dict` — backward-compatible, self-resolving
  Why: existing callers use run_check(); new callers (check_engine) use execute().
  When to use execute(): all NEW code. run_check() exists for backward compatibility only.

- **VisualValidationMixin** — for checks that need page images
  - `_validate_visually(images: list[Image]) -> ...`
  - Why list[Image] not list[bytes]: images stay as domain objects; bytes are LLM wire format
  - `Image.get_bytes()` called inside mixin just before base64 encode
  - Concrete check services that use vision: fair_balance_check, safety_check, template_compliance_check

- **Where new checks go:**
  - rco_core-style: `rco_core/rco_check/` for ABCs and new Protocol additions
  - New check service: `services/{name}_check/src/{name}_check/`
    - `rco_pattern.py` — input model, output model, outline, concrete check class
    - `check.py` — legacy V1 format (exists in most services; do NOT add more here)
  - Must use `StatementCheck` or `TacticCheck` from `rco_core/rco_check/`, NOT deprecated
    `statement_checker.StatementCheck` or `check_base.StatementCheck`

- **NFR: TDD is mandatory for all check implementations**
  Failing test committed BEFORE any production code in check services.

---

### 3. `features/compliance-checks.devlang`
**What it covers:** All compliance checks — what each verifies, where it lives, its current V2 status.

**Contents:**
- **Statement-Level Checks (11 services):**
  | Check | Service | What it verifies | Data sources | V2 status |
  | CFL | cfl_check | Is claim supported by FDA drug label? | Label vector index (VectorSearch) | ✅ rco_pattern.py done |
  | Label | label_check | Does claim align with FDA-approved labeling? | Label index + filter | stub needed |
  | Reference | reference_check | Do cited superscripts exist in reference DB? | Cascade search + reranking | stub needed |
  | Similarity | similarity_check | Does claim match historically-approved statement? | Claim vector index KNN | stub needed |
  | MCI | mci_check | Is claim a misleading comparison? | Context + LLM | stub needed |
  | TNM | tnm_check | Is claim truthful and not misleading? (3 sub-checks) | Label index + brand config | stub needed |
  | Dosage | dosage_check | Is dosage claim correctly stated? | Label index | unknown |
  | Limitation | limitation_check | Are limitation statements present/accurate? | Label index | unknown |
  | Spelling | spelling_check | Spelling/grammar in statement? | None (direct LLM) | unknown |
  | CflStatement | cfl_check | (reused) Specific CFL pattern | See cfl_check | ✅ done |

- **TNM sub-checks (important — not three separate checks):**
  TNM is ONE check service with THREE internal validations run as a single check:
  1. Time-sensitive claims (launch date in past → pass)
  2. Adverse event rates (compare claim vs label AE rates)
  3. Unsupported superiority claims (detect comparative language without evidence)
  All three must pass for TNM to pass.

- **Tactic-Level Checks (10 services):**
  | Check | Service | What it verifies | Data sources | V2 status |
  | FairBalance | fair_balance_check | Benefits/risks balance appropriate? | Visual (page images) | stub needed |
  | Safety/ISI | safety_check | ISI visibility + content correct? | Visual + label index | stub needed |
  | Template | template_compliance_check | Document follows brand template? | Visual + template DB | stub needed |
  | TCGSimilarity | tcg_similarity_check | Tables/charts match approved TCG content? | TCG vector index | stub needed |
  | Indication | indication_check | Indicated uses correctly stated? | Label + indication config | stub needed |
  | BrandCentral | brand_central_tactic_check | Conforms to brand guidelines? | Brand config | unknown |
  | EnhancedRef | enhanced_reference_tactic_check | Enhanced reference backing? | Reference index | unknown |
  | Lockup | lockup_tactic_check | Visual lockup compliance? | Template config | unknown |
  | ProductName | product_name_tactic_check | Product name used correctly? | Brand config | unknown |
  | SpellingGrammar | spelling_grammar_tactic_check | Tactic-level spelling/grammar? | Direct LLM | unknown |

- **Golden document checks (special category):**
  - `SafetyValidationCheck(TacticCheck)` ABC for checks comparing tactic vs golden document
  - golden_data_pipeline produces the baseline; safety_check consumes it
  - GoldenDocAnalysisResult lives in rco_ingestion (NOT rco_document — it's a pipeline output)

- **Where to find the check taxonomy:** `check_base/src/check_base/` + each `{name}_check/`
- **Where to add a new check:** create `services/{name}_check/`, add rco_pattern.py stub first

---

### 4. `features/ingestion-pipeline.devlang`
**What it covers:** How documents get from upload to processed statements ready for checking.

**Contents:**
- **The 6-stage AOT (Anatomy of Tactic) pipeline:**
  Stage 1: init — split PDF → page images (parallel per page)
  Stage 2: page_processor — OCR + layout analysis (Fargate Map state, ≤5 concurrent)
  Stage 3: merge — combine page results into document-level PageAnalysisResult
  Stage 4: extraction — LLM call extracts statements + bounding boxes
  Stage 5: consolidation — deduplicate overlapping statements
  Stage 6: materiality — LLM classifies each statement (boilerplate vs material claim)
  Where: `aot_pipeline` service, `rco_core/rco_ingestion/AOTPipeline`

- **Materiality filter (Stage 6 detail):**
  DraftStatements where `may_be_material() == False` skip the LLM materiality call.
  `may_be_material()` is from `rco_materiality.MayBeMaterial` Protocol.
  DraftStatement always returns True (all claims are candidates). Boilerplate detection
  is a separate pre-screen before Stage 6, not Stage 6 itself.
  IMPORTANT: Materiality has NOTHING to do with golden documents or SafetyValidationCheck.

- **Item types entering the pipeline:**
  - `DraftTacticItem` — in-review PDF tactic (asset.models)
  - `AfdTacticItem` — approved AFD source document (asset.models)
  - `AfdTacticFile` — AFD file attachment (asset.models)
  - `ReferenceItem` — scientific reference document (reference service)
  Where: `services/asset/src/asset/models.py` (DraftTacticItem, AfdTacticItem, AfdTacticFile),
         `services/reference_ingestion/` (ReferenceItem)

- **BaseIngestionService[TDoc, TChunk]** (`rco_core/rco_ingestion/`)
  Template method: parse() → embed() → upsert() → build_result()
  parse() MUST call `AOTPipeline().dissect(doc)` internally — never re-implement the pipeline loop
  Three concrete implementations:
  - AfdIngestionService (ingests AfdTacticFile → ClaimVectorDbDoc)
  - ReferenceIngestionService (ingests ReferenceItem → ReferenceVectorDbDoc)
  - GoldenDataPipelineService (runs AOT against golden docs for forensic baseline)
  Where: `services/afd_ingestion/`, `services/reference_ingestion/`, `services/golden_data_pipeline/`

- **Upload → jobs routing:**
  External upload → S3 landing_zone → SQS ingestion queue → ingestion-worker creates Job →
  Step Functions run_job pipeline (6-stage AOT) → Fargate workers for checks
  Where: `apps/ingestion/main.py` (intake), `apps/jobs/main.py` (job lifecycle + pipelines)
  Job pipelines registered in apps/jobs/main.py: run_job_pipeline, statement_check_pipeline,
  golden_data_pipeline, forensic_evaluation_pipeline

---

### 5. `features/vector-search.devlang`
**What it covers:** The three OpenSearch indexes — what they contain, which checks use them.

**Contents:**
- **Reference Index** (`reference_vector_db` service)
  Contains: scientific papers, FDA drug labels, label sections
  Used by: CFL, label_check, reference_check, TNM, safety_check
  Search type: CascadeSearchRequirement (hierarchical: exact match → broad → semantic)

- **Claim Index** (`claim_vector_db` service)
  Contains: AFD-approved statements from reference documents (ground truth claims)
  Used by: similarity_check
  Search type: VectorSearchRequirement (KNN with optional relaxed retry)
  Similarity check special behavior: if no results with strict filters → retry with relaxed filters

- **TCG Index** (`tcg_vector_db` service)
  Contains: tables, charts, graphs from approved AFD documents
  Used by: tcg_similarity_check
  Search type: VectorSearchRequirement (visual + text hybrid)

- **Search requirement types and when to use each:**
  - VectorSearchRequirement: semantic similarity with optional filters + threshold + reranking
  - CascadeSearchRequirement: try most-specific search first; if empty → broaden scope →
    stop on first non-empty result. Use when exact citation lookup is preferred over broad similarity.
  - Why cascade: reference validation needs exact match first (superscript [1] → paper [1]),
    falls back to title search if index doesn't have the exact ID

- **Index configuration**: vectordb_config service + config.yaml `infra.vectordb` section
- **Where to add new searches**: add `VectorSearchRequirement` to check's `data_requirements` ClassVar

---

### 6. `features/service-and-handler-pattern.devlang`
**What it covers:** The canonical pattern for services, repos, handlers, and DI wiring.

**Contents:**
- **Service-Repo-Handler layout:**
  - Service: `services/{name}/src/{name}/service.py` — business logic, uses provide()
  - Repo: `services/{name}/src/{name}/service.py` (or `repo.py`) — extends DatabaseRepository
  - Handler: `services/{name}/src/{name}/handler.py` — REST routes, delegates to service
  - Models: `services/{name}/src/{name}/models.py` — Pydantic items + DTOs
  - Public API: `services/{name}/src/{name}/__init__.py` — explicit __all__ exports

- **Dependency injection with provide():**
  ```python
  class BrandService(Service):
      repo = provide(BrandDynamoRepo)            # database resource
      master_table = provide(MasterTableService) # composed service
  ```
  provide() returns a callable that resolves at call time: `self.repo().save(item)`
  Constructor injection for one-off: `def __init__(self, dep: DepType) -> None`

- **Handler in service, re-exported in app (facade pattern):**
  Handler is implemented in the service package (owns the business logic).
  App re-exports it: `apps/admin/handlers/brands/handler.py` contains only:
  `from brand import BrandHandler as BrandHandler`
  Why: handler is tightly coupled to service; keeping it in service package avoids duplication.
  App's pyproject.toml declares the service as a dependency.

- **Admin app facade handler layout:**
  17 handler domains: audit, brands, checks, configs, documents, geographies, indications,
  lookup, organizations, prompts, rco_configs, recovery, references, rules, stats, users, auth
  Each: `apps/admin/handlers/{domain}/handler.py` (re-export) + `__init__.py` + optional `schemas.py`

- **Observability decorators:**
  - `@auditable(action="create", resource_id_param="item")` — SOC2 audit trail for mutations
  - `@observable` — service-level instrumentation (timing, invocation count)
  - `@metered("metric.name")` — custom metrics emission
  Where to apply: all mutating service methods (create, update, delete, toggle, assign, revoke)
  Read-only methods: do NOT add @auditable

- **Logging requirement:**
  ALL handlers and services must use `MaestroLogger.get_logger(__name__)`.
  NEVER `import logging; logging.getLogger(...)` in handlers or services.
  Why: MaestroLogger provides TraceContext injection and works before MaestroApp initializes.

- **Exception hierarchy:**
  No global ApplicationError base. Exceptions are domain-scoped per package.
  Framework-level: NotFoundError, BadRequestError (from Maestro).
  Service-level examples: AuthenticationError (auth), LlmCallError (rate_limiter).
  Pattern: `class ServiceNameError(Exception): pass` base + specific subclasses.

- **Test pattern:**
  conftest.py dynamically loads main.py via `sys.modules['main'] = importlib.import_module()`
  to avoid cross-suite contamination between apps.
  Never mock the unit under test; mock collaborators (Database, LLM, VectorDB).
  Use `MaestroApp.for_testing()` for isolated instances with in-memory infra.

---

### 7. `features/api-surface.devlang`
**What it covers:** All HTTP apps, the facade, handler organization, and open architectural decisions.

**Contents:**
- **App inventory** (39 apps in .maestro/registry.yaml):
  Public HTTP via facade: admin, review, tenant, forensic, jobs, statements, integrations,
                           veeva_documents, webhooks, source_documents
  Isolated (not in facade): agent_api
  Workers: ingestion-worker, statement-check-worker, tactic-check-worker, job-queue-worker
  Internal: facade itself (entry point), rate-limiter

- **Facade pattern:**
  Single HTTPS entry point: `apps/facade/`
  `apps/facade/_domains.py` mounts all public apps as path prefixes
  Adding a new app to public API: register in _domains.py + .maestro/registry.yaml (via CLI)
  Do NOT directly edit registry.yaml — use `maestro app add <name>`

- **API coverage expansion (in-progress, status as of 2026-04-27):**
  13 endpoints being wired across 4 priority tiers. See `tasks/2026-04-27-01-api-coverage-expansion.devlang`.
  OPEN DECISIONS blocking implementation:
  - OD1: Does http.base_path prepend to handler routes or act as mount prefix? (affects integrations, veeva_documents)
  - OD2: PageEvaluationService class name (affects forensic_query)
  - OD3: AotPipelineService class name (affects aot_processing)
  - OD4: agent_api persistence layer — DynamoDB vs Postgres (affects repos in agent_api)
  - OD5: ToolsHandler tool catalog — static constant vs config-driven
  - OD6: ReviewHandler provide() deps — need to read services/comment/src/ first

- **agent_api service:**
  Isolated — NOT in facade. Has its own app at apps/agent_api/.
  5 handlers: AgentsHandler, RunsHandler, SkillsHandler, ThreadsHandler, ToolsHandler
  Status: handlers implemented in services/agent_api/; persistence layer pending OD4.

- **Config-driven routing:**
  Routes are declared via handler decorators (@get, @post, etc.) — NOT static YAML.
  OpenAPI spec generated from handler decorators at runtime.

---

### 8. `features/v2-architecture.devlang`
**What it covers:** The V1→V2 architectural shift — what changed, what patterns to use, current state.

**Contents:**
- **V1 (production):**
  Flat DynamoDB storage. Checks return untyped dict results. No domain model.
  Entry: legacy `check.py` files in each service. StatementCheck from statement_checker service.
  Legacy code: `services/{name}_check/src/{name}_check/check.py` — DO NOT ADD MORE HERE.

- **V2 (in development):**
  Entity-graph storage. rco_core domain packages. Typed check framework (check_base).
  Check engine (CheckStepEngine) enables DB-driven pipeline upgrades.
  Entry: `rco_pattern.py` in each check service. StatementCheck from `rco_core/rco_check/`.

- **Versioned model pattern** (`@versioned_model` decorator):
  ```python
  @versioned_model("asset", version="v2", previous=UploadedAssetV1Item, adapter=_AssetV1Adapter())
  class AssetItem(DatabaseItem, TextContentMixin, FileContentMixin): ...
  ```
  V2 model is canonical. V1 model exists only for backward compatibility (read path).
  Adapter maps V1 field names (PascalCase) to V2 field names (snake_case).
  Field mapping lives on the adapter — not in handlers or service methods.
  Where: `services/asset/src/asset/models.py` (canonical example)

- **Capability mixins (V2 pattern):**
  Instead of inspecting `asset_type` string, dispatch on capability protocol:
  - `TextContentMixin` → implements `ProvidesText`
  - `FileContentMixin` → implements `ProvidesFile`
  - `OcrContentMixin` → implements `ProvidesOcr`
  - `PaginationMixin` → implements `ProvidesPages`
  Concrete models compose mixins. Consumers check isinstance(asset, ProvidesText).

- **What's complete in V2:**
  - rco_core packages: all 9 scaffolded, types defined
  - check_base: Check ABC, all CheckDataRequirement types, CheckInput/CheckResult
  - cfl_check: rco_pattern.py complete — canonical example
  - @versioned_model decorator: implemented in asset service
  - Dual-path execution: execute() + run_check() coexistence established

- **What's in-progress in V2:**
  - 10 check services: need rco_pattern.py stubs (task: 2026-04-26-05-check-services-expansion.devlang)
  - rco_core type safety: VisionLLMResource Protocol, list[Image] signature (branch: core-validation)
  - API coverage expansion: 13 new endpoints (task: 2026-04-27-01-api-coverage-expansion.devlang)
  - Package rename: maestro_ prefix migration in progress (MIGRATION.md)

- **Key V2 rule:** New check services must use rco_core ABCs, not V1 service ABCs.
  If you see `from statement_checker import StatementCheck` — that's V1. Use `rco_check`.

---

### 9. `migrations/maestro-package-rename.devlang`
**What it covers:** The active migration from old package names to `maestro_`-prefixed names.

**Contents:**
- Complete mapping: 56 packages renamed (core→maestro_core, database→maestro_database, etc.)
- Import path changes: `from core.X` → `from maestro_core.X`
- pyproject.toml: both `[project.dependencies]` and `[tool.uv.sources]` need updates
- Verification steps: uv sync → pytest → mypy --strict
- Status: guide written (MIGRATION.md), migration ongoing
- Full rename table (all 56 pairs) from MIGRATION.md

---

## File Format

Each file wraps content in a DEVLANG `<context>` block (since these are standing context,
not task instructions or feature implementations):

```xml
<context id="slug-id">
  <!--
    STATUS: complete | in-progress | partial
    LAST UPDATED: YYYY-MM-DD
    SOURCE: task files and/or code locations used to verify this
    
    [For in-progress items, list pending work here]
  -->

  <codebase>
    <patterns>
      <!-- Prose descriptions of what exists and why, organized by topic.
           File paths included for navigation.
           Design decisions include the rationale inline. -->
    </patterns>
  </codebase>
</context>
```

The `<codebase><patterns>` block is intentionally prose-heavy, organized into named sections
using XML comments (`<!-- Section Name -->`). The goal is human and AI readability, not
schema compliance. File paths appear as `path/to/file.py` inline in prose.

---

## CLAUDE.md Update

In `CLAUDE.md`, the "Project Context" section currently lists 4 files. Add the new paths:

```
## Project Context
Split across 4 files in `_guides/` — load all when processing project context:
- [project.devlang](./_guides/project.devlang)
- [architecture.devlang](./_guides/architecture.devlang)
- [standards.devlang](./_guides/standards.devlang)
- [infra.devlang](./_guides/infra.devlang)

Feature and pattern context — load when working in relevant areas:
- [features/](./_guides/features/) — domain model, check framework, compliance checks,
  ingestion pipeline, vector search, service/handler patterns, API surface, V2 architecture
- [migrations/](./_guides/migrations/) — active package rename migration
```

---

## Execution Order

1. Create `_guides/features/` directory entries (write all 8 files)
2. Create `_guides/migrations/` directory entry (write 1 file)
3. Update `CLAUDE.md` to reference new folders
4. Verify: count files in each dir, spot-check content against source task files

---

## Verification

- `ls _guides/features/` returns 8 `.devlang` files
- `ls _guides/migrations/` returns 1 `.devlang` file
- Spot-check 3 files: domain-model.devlang references rco_identity BoundingBox correctly;
  check-framework.devlang has correct data_requirements ClassVar explanation;
  compliance-checks.devlang has all 21 checks listed
- CLAUDE.md updated with new folder references
- No existing `_guides/*.devlang` files modified
