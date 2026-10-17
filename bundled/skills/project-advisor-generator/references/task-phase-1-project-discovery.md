## Phase 1: Project Discovery

### 1a. Identify the project root and basic metadata

Read these files (skip any that don't exist) — run reads in parallel:

| File | Purpose |
|------|---------|
| `README.md` | Project overview, purpose, setup instructions |
| `AGENTS.md` | Existing agent context (if any) |
| `package.json` | Node/frontend project metadata and dependencies |
| `pyproject.toml` | Python project metadata and dependencies |
| `Cargo.toml` | Rust project metadata |
| `go.mod` | Go project metadata |
| `.claude/` | Existing Claude Code configuration |
| `docker-compose.yml` / `Dockerfile` | Container configuration |
| `template.yaml` / `serverless.yml` | Serverless/IaC configuration |
| `tsconfig.json` | TypeScript configuration |
| `.eslintrc*` / `biome.json` | Linting configuration |
| `jest.config*` / `vitest.config*` / `pytest.ini` | Test configuration |
| `Makefile` / `justfile` | Task runners |
| `.github/workflows/` | CI/CD pipelines |
| `nx.json` / `turbo.json` / `pnpm-workspace.yaml` | Monorepo configuration |

Extract:
- **Project name**: from manifest or directory name
- **Language(s)**: primary and secondary
- **Framework(s)**: Next.js, FastAPI, Express, Django, Spring, etc.
- **Project type**: frontend, backend, full-stack, library/package, monorepo, CLI, infrastructure
- **Package manager**: npm, pnpm, yarn, uv, pip, cargo, etc.
- **Monorepo structure**: if applicable, map workspaces/packages
- **Cloud/infra**: AWS, GCP, Azure, Vercel, Cloudflare, Docker, Kubernetes
- **Database(s)**: DynamoDB, PostgreSQL, MongoDB, Redis, etc.
- **Auth approach**: JWT, OAuth, session-based, NextAuth, Passport, etc.

### 1b. Map the directory tree

Use Glob to find source files (`**/*.py`, `**/*.ts`, `**/*.tsx`) and understand the project's shape.

For large projects, focus on:
- Top-level directory listing
- `src/` or primary source directory structure (2-3 levels deep)
- Key configuration files
- Test directory structure

### 1c. Identify the architecture pattern

Determine which architecture the project follows:
- **Layered**: controllers → services → repositories → models
- **Feature-based**: feature modules with co-located logic
- **Domain-driven**: bounded contexts, aggregates, value objects
- **Hexagonal/Ports & Adapters**: core domain, ports, adapters
- **Monolith**: single deployable unit
- **Microservices**: multiple independent services
- **Serverless**: Lambda/Cloud Functions
- **Jamstack**: static generation with API layer

---

