# Fix API Gateway V2 integration limit by using catch-all method routing

## Context

AWS API Gateway V2 (HTTP API) enforces a default limit of **300 integrations per API**. The current code in `_cf_api_gateway.py` generates **5 HTTP method entries** (get, post, put, patch, delete) x **2 path patterns** (prefix, prefix/{proxy+}) per Lambda prefix. With 18 prefixes in the real deployment, that is 180 integrations -- approaching the limit and already failing.

API Gateway V2 counts each (path, method) combination as a separate integration even when they share the same Lambda URI. The fix: replace 5 individual method entries with a single `x-amazon-apigateway-any-method` catch-all per path. This is AWS documented OpenAPI extension for catch-all routing.

**Impact:** 180 integrations -> 36 (5x reduction). No behavioral change -- Lambda already receives the real HTTP method in the event payload.

**OpenAPI framework package (`maestro_openapi`):** Completely unaffected. It generates standard OpenAPI 3.0.1 specs with per-method operations. It has no knowledge of `x-amazon-apigateway-*` extensions, no dependency on the deploy package, and no code path that would be impacted by this change.

## Files to modify

- `src/di-testing/deploy/src/maestro_deploy/_cf_api_gateway.py` (source)
- `src/di-testing/deploy/tests/test_cf_api_gateway.py` (tests)
- `src/di-testing/deploy/tests/test_iac_generator.py` (tests)

## Plan

### Phase 1: Update tests to expect `x-amazon-apigateway-any-method`

**`test_cf_api_gateway.py`:**

1. Remove `_PROXY_HTTP_METHODS` from the import (line 10).

2. **Rewrite `test_build_shared_api_gateway_proxy_paths_have_all_standard_methods`** (line 374) -- rename to `test_build_shared_api_gateway_proxy_paths_use_catch_all_method`. Assert that each proxy path contains a single `x-amazon-apigateway-any-method` key instead of 5 individual method keys.

3. **Update `test_build_shared_api_gateway_openapi_spec_includes_amazon_integration`** (line 249) -- change `paths["/items"]["get"]` to `paths["/items"]["x-amazon-apigateway-any-method"]`.

4. **Update `test_build_shared_api_gateway_proxy_integration_points_to_correct_lambda`** (line 391) -- change `paths["/items"]["get"]` to `paths["/items"]["x-amazon-apigateway-any-method"]`.

5. **Update `test_build_shared_api_gateway_integration_count_below_limit`** (line 409) -- the assertion `total_integrations <= 300` still passes (30 apps x 1 prefix x 2 patterns x 1 method = 60). No change needed beyond verifying it still passes.

**`test_iac_generator.py`:**

6. **Update `test_function_with_http_trigger_gets_shared_api_gateway`** (line 530) -- change `assert "get" in body["paths"]["/items"]` to `assert "x-amazon-apigateway-any-method" in body["paths"]["/items"]`. Change integration access from `["get"]` to `["x-amazon-apigateway-any-method"]`.

7. **Update `test_shared_api_gateway_multiple_apps`** (line 587) -- change all `assert "get" in ...` and `assert "post" in ...` to `assert "x-amazon-apigateway-any-method" in ...`. Update integration URI access from `["get"]` to `["x-amazon-apigateway-any-method"]`.

### Phase 2: Update `_cf_api_gateway.py` to use catch-all method

8. **Remove `_PROXY_HTTP_METHODS` constant** (line 20).

9. **Replace the dict comprehension** (lines 136-143) with single catch-all entry per path pattern.

10. **Update module docstring** (lines 1-12) -- describe the catch-all approach instead of per-method approach.

### Phase 3: Run tests and verify

UV_INDEX_URL=https://pypi.org/simple uv run pytest src/di-testing/deploy/tests/test_cf_api_gateway.py -v
UV_INDEX_URL=https://pypi.org/simple uv run pytest src/di-testing/deploy/tests/test_iac_generator.py -v
UV_INDEX_URL=https://pypi.org/simple uv run pytest src/di-testing/deploy/tests/ -v
