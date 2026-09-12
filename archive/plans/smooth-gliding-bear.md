# Plan: Fix and Fill Docstrings with Domain Meaning

## Context

The `maestro docs audit --fix` command generated 1,092 placeholder TODO docstrings across 230 files. These have two problems:
1. **66 files have syntactically misplaced docstrings** — placed inside function signatures between parameters (breaks IDE parsing, only works by accident as string literals)
2. **All content is placeholder** — `"""TODO: create.\n\nArgs:\n    trigger (HttpTrigger): TODO.\n"""` provides zero value

The goal: fix placement, then fill with **meaningful domain documentation** that communicates business relationships, entity purpose, and why things exist — not just mechanical "creates a record" descriptions.

## Docstring Standard

**Handlers and service public methods** — Full Google-style:
- One-line imperative summary that communicates business meaning
- Args: every parameter documented with its purpose (not just type echo)
- Returns: what the caller gets and why it matters
- Raises: when non-obvious

**Models, schemas, internal helpers** — Concise but complete:
- Class docstring explaining what this entity IS in the domain and how it relates to other entities
- Method docstrings for any non-obvious logic (skip trivial getters where name + type say it all)
- Constants/class vars documented inline if their name isn't self-explanatory

**Key principle**: Every docstring should answer "what is this in the business domain?" not just "what does this code do mechanically?"

Example transformation:
```python
# BEFORE (generated placeholder):
"""TODO: create llm config.

Args:
    trigger (HttpTrigger): TODO.
    body (CreateLLMConfigRequest): TODO.

Returns:
    LLMConfigResponse: TODO.
"""

# AFTER (domain-aware):
"""Register a new LLM provider configuration for use in compliance checks.

LLM configs define which AI model and parameters are used when a check service
needs to invoke an LLM (e.g., reference validation, claim extraction). Each config
is scoped to a provider (OpenAI, Anthropic, Bedrock) and linked to an RCO master
via the master table.

Args:
    trigger: HTTP request context.
    body: LLM configuration to create — must include a unique llm_config_id,
        the provider/model pair, and API key reference (secret name, never raw key).

Returns:
    The created configuration with server-assigned metadata.

Raises:
    BadRequestError: If llm_config_id is missing.
"""
```

## Execution Plan

### Phase 0: Fix Placement Bugs (all 66 files)

Move misplaced docstrings from inside function signatures to after the `)` closing line. This is a mechanical fix — no content changes.

Files affected (all handlers with multi-line signatures):
- `apps/admin/handlers/configs/handler.py` (27 docstrings)
- `apps/admin/handlers/rco_configs/handler.py`
- `apps/admin/handlers/stats/handler.py`
- `apps/admin/handlers/recovery/handler.py`
- `apps/tenant/tenant_handlers/bootstrap/handler.py`
- `apps/tenant/tenant_handlers/images/handler.py`
- `apps/test_brand_pg/main.py`
- `apps/results/main.py`
- `apps/test_vectordb/main.py`
- `services/organization/src/organization/*.py` (5 files)
- `services/observability_query/src/observability_query/handler.py`
- `services/statement_checker/src/statement_checker/handler.py`
- ... (66 total — run detection script to get full list)

### Phase 1: Core Domain Packages (highest relationship density)

These define the entities everything else references. Docstrings here establish vocabulary used everywhere.

1. **master_table** — The routing table: links (brand × indication × geography) to LLM and VectorDB configs
2. **llm_config** — AI model configurations consumed by check services
3. **vectordb_config** — OpenSearch index configurations for claim/reference/TCG search
4. **system_config** — System-wide settings (rate limiters, feature toggles)
5. **rco_identity** (if TODO docstrings present) — RcoContext and identity protocols

### Phase 2: Admin App (public API surface)

- `apps/admin/handlers/configs/handler.py` (27 TODOs)
- `apps/admin/handlers/configs/schemas.py`
- `apps/admin/handlers/rco_configs/handler.py`
- `apps/admin/handlers/rco_configs/schemas.py`
- `apps/admin/handlers/stats/handler.py`
- `apps/admin/handlers/recovery/handler.py`

### Phase 3: Document & Asset Domain

- `services/document/` (64 TODOs) — Tactic documents, AFD/Draft/ISA types
- `services/asset/` (29 TODOs) — File storage, processing status
- `services/resource_files/` — Source document file management

### Phase 4: Check Framework

- `services/check/` — Check orchestration and config
- `services/check_base/` — Base check service patterns
- `services/statement_checker/` — Statement-level check dispatch
- `services/reference_check/`, `services/cfl_check/`, `services/label_check/`, etc. (rco_pattern files)

### Phase 5: Pipeline & Ingestion

- `services/aot_pipeline/` (24 TODOs) — 6-stage extraction pipeline
- `services/afd_ingestion/` — AFD document ingestion
- `services/reference_ingestion/` — Reference ingestion into vector store
- `apps/ingestion/`, `apps/pipeline/`

### Phase 6: Vector Search

- `services/reference_vector_db/` — Reference OpenSearch index
- `services/claim_vector_db/` — Claim OpenSearch index
- `services/tcg_vector_db/` — TCG similarity index
- `services/filename_vector_db/` — Filename resolution index

### Phase 7: Agent API & Organization

- `services/agent_api/` (59 TODOs) — AI agent management (agents, runs, threads, tools, skills)
- `services/organization/` — Tenant/org management

### Phase 8: Supporting Services

- `services/comment/`, `services/feedback/`, `services/audit_log/`
- `services/brand/`, `services/geography/`, `services/indication/`
- `services/product/`, `services/user/`, `services/job/`
- `services/token_bucket/`, `services/auth/`

### Phase 9: Remaining Services

- `services/rco_*` (rco_document, rco_statement, rco_tactic, rco_reference, rco_image, rco_lookup, rco_check)
- `services/statement/`, `services/statement_result/`, `services/tactic_result/`
- `services/golden_doc/`, `services/golden_data_pipeline/`
- `services/veeva/`, `services/veeva_batch/`, `services/veeva_config/`
- `services/forensic_evaluation/`, `services/forensic_result/`

### Phase 10: Apps & Workflows

- Remaining app files (`apps/facade/`, `apps/tenant/`, `apps/review/`, etc.)
- `workflows/migrate_*.py`

## Commit Strategy

One commit per service package (or small group of related packages):
```
docs(master_table): add domain docstrings — routing table linking brand/indication/geography to configs
docs(admin): fix misplaced docstrings and add domain documentation for config endpoints
docs(document): document tactic model hierarchy and statement extraction relationships
```

## Verification

After each batch:
1. `python -c "import ast; ast.parse(open('file.py').read())"` on every modified file to verify syntax
2. `uv run --package <pkg> python -c "import <pkg>"` to verify importability
3. Full test suite at the end: `uv run pytest services/<pkg>/tests/`

## Domain Reference Sources

When writing docstrings, reference these for business context:
- `_guides/features/domain-model.devlang` — Entity hierarchy and relationships
- `_guides/features/check-framework.devlang` — Check system design
- `_guides/features/ingestion-pipeline.devlang` — Pipeline stages
- `_guides/features/vector-search.devlang` — Vector index purposes
- `_guides/features/service-and-handler-pattern.devlang` — Service/handler conventions
