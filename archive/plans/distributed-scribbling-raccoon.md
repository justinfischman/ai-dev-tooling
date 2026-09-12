# Plan: Create Standalone Auth App

## Context

The `/auth/me` endpoint currently lives inside the admin app (`apps/admin/`), making its full URL `/admin/auth/me`. Auth is a cross-cutting concern used by all clients — it shouldn't be nested under `/admin`. We're creating a dedicated `auth` app so the endpoint is simply `/auth/me`.

The `auth` service package already exports `AuthHandler` and all schemas (`services/auth/src/auth/admin_handler.py`). The handler in `apps/admin/handlers/auth/` is a duplicate of the service-level handler. The new app will import directly from the `auth` service package.

The admin-only route (`POST /admin/auth/revoke-session`) stays in the admin app.

---

## Steps

### 1. Create `apps/auth_app/config.yaml`

```yaml
http:
  base_path: /auth

variables:
  - COOKIE_DOMAIN
  - DEBUG
```

### 2. Create `apps/auth_app/pyproject.toml`

Based on `hello_world` pattern. Dependencies: `auth`, `user`, `maestro-app[aws-core]`, `maestro-authenticator[msentra]`, `maestro-core`, `maestro-handler`, `maestro-service`, `pyyaml`, `PyJWT[crypto]`.

### 3. Create `apps/auth_app/main.py`

Composition root. Registers:
- `UserRepo`, `RevokedTokenRepo` (from `user`)
- `UserService` (from `user`)
- `AuthService` (from `auth`)
- `AuthHandler` (from `auth` — the one in `services/auth/src/auth/admin_handler.py`)

Uses the same `build_app()` + `_LazyApp` pattern.

### 4. Create `apps/auth_app/function_handler.py`

Standard Lambda adapter — identical to `hello_world/function_handler.py`.

### 5. Update the `AuthHandler` route prefixes in `services/auth/src/auth/admin_handler.py`

Currently routes are `/auth/me`, `/auth/logout`, etc. With `base_path: /auth`, the handler routes should be just `/me`, `/logout`, `/msentra-sso`, `/check-email`, `/reset-password`.

**But wait** — this handler is also used by the admin app (which has `base_path: /admin`). The admin app needs these at `/auth/me` relative to its base. So we need to **split the handler**:

- **New `auth.handler` module** — routes without `/auth/` prefix (`/me`, `/logout`, `/msentra-sso`, `/check-email`, `/reset-password`). Used by the new auth app.
- **Existing `auth.admin_handler`** — keeps current routes (`/auth/*`) + the admin-only `/admin/auth/revoke-session`. Stays used by admin app.

Actually simpler: keep the existing `admin_handler.py` untouched for the admin app. Create a new handler class in the auth service that has the same logic but routes at `/me`, `/logout`, etc. — or just set the auth app's `base_path: ""` and keep routes as `/auth/me`.

**Simplest approach:** Set `base_path: ""` (empty) on the new auth app. The handler routes are already `/auth/me`, `/auth/logout`, etc. No handler changes needed.

### Revised Step 1: `config.yaml`

```yaml
http:
  base_path: ""

variables:
  - COOKIE_DOMAIN
  - DEBUG
```

This gives us `/auth/me`, `/auth/logout`, `/auth/msentra-sso`, `/auth/check-email`, `/auth/reset-password` — exactly what we want.

### 6. Remove auth handler from admin app (optional — defer)

The admin app currently has its own copy at `apps/admin/handlers/auth/`. Once the new auth app is deployed, we can remove the duplicate from admin. But we should NOT remove the admin-only `revoke-session` route. For now, leave the admin app untouched — the new auth app provides the correct URL, the admin app's copy still works for existing integrations.

### 7. Register with maestro CLI

Run `maestro app add auth_app` to register the new app in `.maestro/registry.yaml`.

---

## Files Created

| File | Source/Pattern |
|------|---------------|
| `apps/auth_app/config.yaml` | New |
| `apps/auth_app/pyproject.toml` | Based on `hello_world` |
| `apps/auth_app/main.py` | Based on `hello_world` |
| `apps/auth_app/function_handler.py` | Copy of `hello_world/function_handler.py` |

## Files NOT Modified

- `apps/admin/` — untouched (keep existing routes working)
- `services/auth/` — untouched (handler already exists with correct routes)

---

## Verification

1. `uv sync --package auth-app-app` — resolves all dependencies
2. `maestro run --app auth_app` — starts locally
3. `GET /auth/me` with valid token returns user profile
4. `POST /auth/logout` returns success + clears cookie
5. `POST /auth/msentra-sso` with valid access_token returns session
