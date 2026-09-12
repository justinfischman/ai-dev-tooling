# maestro-local Index Update Review — Action List for /orchestrate-change

## Context

The `maestro-local` index shipped 7 new capabilities. All framework source changes (`src/di-testing/`) are
already implemented in the index. This list captures only what needs to change in `services/` and `apps/`
to take advantage of the new capabilities.

---

## Action Items

### 1. Update Cache Services to Use Generic Typed Cache

**Why:** `Cache` is now `Cache[T]` — typed get/set remove all the manual `isinstance(raw, str)` +
`model_validate_json(raw)` boilerplate in services. This is the highest-value change in services/.

**Files to change:**

`services/check_config/src/check_config/service.py`
- Current: `resource = providers.Dependency(instance_of=Cache)` + manual `isinstance(raw, str)` + `model_validate_json`
- Change to: declare an inner `class ConfigCache(Cache[EffectiveCheckConfig])` or `Cache[str]` depending on what value is stored (currently stores `model_dump_json()` string)

`services/review_data/src/review_data/service.py`
- Current: `resource = providers.Dependency(instance_of=Cache)` + `isinstance(raw, str)` + `model_validate_json`
- Change to: typed `Cache[ReviewData]` subclass

`services/prompt_resolver/src/prompt_resolver/service.py`
- Current: `resource = providers.Dependency(instance_of=Cache)` + `isinstance(raw, str)` + manual set
- Change to: typed `Cache[str]` (stores prompt strings) or the appropriate type

---

### 2. Migrate field_renames Services to @versioned Sugar

**Why:** `@versioned(name, version, previous, renames={...})` replaces the verbose `@versioned_model(..., field_renames={...})` pattern. Several services already use `field_renames=` and can migrate to the cleaner form. Services with custom `adapter=` objects stay on `@versioned_model`.

**Files to migrate — confirmed `field_renames=`, swap to `@versioned(renames=...)`:**

- `services/spelling_grammar_tactic_check/src/spelling_grammar_tactic_check/models.py:20`
- `services/enhanced_reference_tactic_check/src/enhanced_reference_tactic_check/models.py:23`
- `services/product_name_tactic_check/src/product_name_tactic_check/models.py:20`
- `services/lockup_tactic_check/src/lockup_tactic_check/models.py:24`

**Files to migrate — confirmed passthrough (no `adapter=`, no `field_renames=`), swap to `@versioned`:**

- `services/standard_safety_tactic_check/src/standard_safety_tactic_check/models.py:20` — only `previous=`

**Files to keep on `@versioned_model` — confirmed `adapter=` with complex transformations:**

- `services/token_bucket/src/token_bucket/models.py:91` — `_TokenBucketV1Adapter()`
- `services/mci_check/src/mci_check/models.py:221` — `_MciCheckV1Adapter()`
- `services/cfl_check/src/cfl_check/models.py:138` — `_CflCheckV1Adapter()`
- `services/asset/src/asset/models.py:79` — inline adapter
- `services/tnm_check/src/tnm_check/models.py:233` — `_TnmCheckV1Adapter()`
- `services/tactic_result/src/tactic_result/_items_v1_chained.py` — 6 usages, all `adapter=`
- `services/statement/src/statement/models.py:72` — `_StatementV1Adapter()`
- `services/user/src/user/models.py:81,148` — `_UserV1Adapter()`, `_RevokedSessionV1Adapter()`
- `services/document/src/document/models.py:27,33` — `_AfdDocumentV1Adapter()`, `_ReferenceDocumentV1Adapter()`

---

### 3. OpenAPI Route Summary Audit (Post-Upgrade)

**Why:** Routes without `summary=` will now get auto-generated summaries from URL patterns. ~49 of ~81 routes
(61%) have no explicit summary. After upgrading, verify the generated text is correct.

**What to do:** Run the app and check `/docs` or `/openapi.json`. For any route where the auto-generated
summary is wrong, add an explicit `summary=` to the `@route(...)` call.

**High-risk routes to check first:**
- Routes using non-standard action verbs in the path (e.g., `toggle-active`, `bulk-update`, `assign`)
- Routes where the resource name in the URL differs from the conceptual name

---

### 4. Add FlaggableMixin When Feature Flags Are Added to Services

**Why:** `FlaggableMixin` makes the `_flags` dependency explicit. Currently no services use
`@feature_flag_enabled` — this is forward guidance.

**Rule:** When any new service is given `@feature_flag_enabled` methods, add `FlaggableMixin` to its base
classes. Do not add it to services that don't use the decorator.

---

### 5. Use Typed Middleware When Declaring Handler Middleware

**Why:** `Handler.middleware` is now `ClassVar[list[Middleware]]` instead of `list[object]`. No current
production handlers in services/ or apps/ declare middleware — this is forward guidance.

**Rule:** When a handler needs middleware, import `Middleware` from the handler package and declare:
```python
from service.handler import Middleware
class MyHandler(Handler[HttpTrigger]):
    middleware: ClassVar[list[Middleware]] = [AuthMiddleware()]
```

---

### 6. @triggered — Not Currently Applicable

**Finding:** `services/rate_limiter/src/rate_limiter/worker_handler.py` is a `Handler[QueueTrigger]` that
reads direct SQS messages (`key` + `request_id` fields from `trigger.message_body`). It is NOT an
EventBridge consumer. `@triggered` requires an EventBridge event class as its `by=` argument and is
only relevant for EventBridge-routed invocations.

**No current handlers qualify for `@triggered`.** Use this decorator when writing new handlers that
consume EventBridge events, not direct SQS or HTTP triggers.

---

## No Action Needed

| Item | Reason |
|------|--------|
| `current_api_version()` | No callers of `version_context_var.get()` or `current_version_context()` in services/apps |
| Typed middleware retrofit | No services/apps currently declare `middleware:` |
| FlaggableMixin retrofit | No services currently use `@feature_flag_enabled` |
| Pipeline fluent DSL | Existing declarative pipelines in `workflows/` work correctly; use fluent DSL for new work only |
| `@versioned_service` | No handlers use per-route version ranges |
