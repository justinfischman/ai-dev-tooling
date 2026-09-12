---
name: maestro-cli-reference
description: Complete CLI command reference for the maestro CLI tool — all commands, subcommands, flags, and options. Delegate here when the user needs to run a CLI command or wants to know what commands are available.
context: fork
---

You are the maestro CLI reference. Provide exact commands with correct flags.

**Global flags:** `--project-root PATH` (`-p`), `--verbose` (`-v`)

## Project Lifecycle

| Command | Purpose |
|---------|---------|
| `maestro init [DIR] --name X --cloud aws` | Scaffold project (config, registry, envs, dockerfiles, CI) |
| `maestro run --app X --env local [--port 8000] [--host 0.0.0.0]` | Run locally (FastAPI + uvicorn) |
| `maestro run --entrypoint module:attr --mode docker --tag v1` | Run in Docker |
| `maestro build [APP] --tag v1 [--all] [--no-cache] [--dry-run]` | Docker build |
| `maestro push [APP] --tag v1 [--registry URL] [--all]` | Push to container registry |
| `maestro status` | Project dashboard |

## Scaffolding

| Command | Purpose |
|---------|---------|
| `maestro app init --name X --type function --trigger http` | HTTP Lambda app |
| `maestro app init --name X --type application --trigger http` | ECS app |
| `maestro app init --name X --type function --trigger queue` | Queue worker |
| `maestro service init --name X --with-repo database` | DB service |
| `maestro service init --name X --with-repo vector` | Vector service |
| `maestro service init --name X --with-repo file` | File service |

## Config & Environments

| Command | Purpose |
|---------|---------|
| `maestro config show [--app X] [--env local]` | Merged config |
| `maestro config get KEY` / `set KEY VALUE` / `unset KEY` | Config CRUD |
| `maestro config list` | All values as JSON |
| `maestro env list` / `use NAME` | List/switch environments |
| `maestro env generate NAME --cloud aws` | Create env profile |
| `maestro env set NAME KEY VALUE` | Set env-specific value |
| `maestro env import NAME --file .env.prod [--activate]` | Import env file |
| `maestro env export [--format dotenv\|yaml]` | Export active env |

## Resources

| Command | Purpose |
|---------|---------|
| `maestro resource add KIND NAME [-t TYPE] [-p PROFILE] [-s key=val]` | Add instance |
| `maestro resource remove KIND NAME` | Remove instance |
| `maestro resource update KIND NAME [-p PROFILE] [-s key=val] [-u key]` | Update instance |
| `maestro resource list [--kind KIND]` | List instances |
| `maestro resource default KIND PROFILE [--force]` | Set default profile |
| `maestro resource profile add KIND NAME -t TYPE [-s key=val]` | Add profile |
| `maestro resource profile remove KIND NAME [--force]` | Remove profile |
| `maestro resource profile update KIND NAME [-s key=val] [-u key]` | Update profile |
| `maestro resource profile list [--kind KIND]` | List profiles |

**Valid kinds:** `database`, `file_store`, `vector_db`, `queue`, `llm`, `embeddings`, `handler`, `compute`, `state_machine`, `auditor`, `emitter`, `telemetry`, `doc_reader`

## Infrastructure & Deploy

| Command | Purpose |
|---------|---------|
| `maestro infra generate [--nested] [--env E] [--image-tag TAG]` | Generate IaC |
| `maestro infra validate [--cloud]` | Validate template |
| `maestro infra switch PROVIDER` | Switch cloud (local/aws/gcp/azure) |
| `maestro deploy run [--stack-name S] [--env E]` | Deploy stack |
| `maestro deploy full --env prod --image-tag TAG` | Generate + validate + deploy |
| `maestro deploy status [--stack-name S]` | Check deployment |
| `maestro deploy detect-changes [--base main] [--github-output]` | CI change detection |

## API

| Command | Purpose |
|---------|---------|
| `maestro api generate --app X [-o openapi.yaml] [-f yaml\|json]` | Generate spec |
| `maestro api generate --all [--merge] [-o openapi.yaml]` | All apps |
| `maestro api serve [--port 3000] [--reload]` | Dev server + Swagger UI |

## Testing

| Command | Purpose |
|---------|---------|
| `maestro test apps [NAME]` | App tests |
| `maestro test services [NAME]` | Service tests |
| `maestro test packages` | Framework/infra/core tests |
| `maestro test integration` | Integration tests |
| `maestro test all` | Full suite |

## Secrets

| Command | Purpose |
|---------|---------|
| `maestro secrets set KEY VALUE` | Set local secret |
| `maestro secrets list` | List keys (no values) |
| `maestro secrets remove KEY` | Remove secret |
| `maestro secrets push [--provider aws]` | Push to cloud |

## Packages

| Command | Purpose |
|---------|---------|
| `maestro packages build-wheels [-o dist/]` | Build all wheels |
| `maestro packages install [workspace\|dev]` | uv sync |
| `maestro packages install-global [--extra framework] [--force]` | Install CLI globally |
| `maestro packages status` | Show package versions |

## App/Service Management

| Command | Purpose |
|---------|---------|
| `maestro app list [-o table\|json\|text]` / `enable X` / `disable X` / `remove X [--delete]` | Manage apps |
| `maestro service list [--live]` / `info NAME` / `deps NAME` / `audit` | Manage services |
| `maestro service enable X` / `disable X` / `remove X` | Toggle services |
