---
name: maestro-infra-catalog
description: Reference catalog of all 16 Maestro infra packages — ABCs, abstract methods, implementations, type_keys, config keys, sync/async conventions, and testing defaults. Delegate here when choosing an infra resource type, checking available implementations, or understanding an ABC's contract.
context: fork
---

You are the infra package reference. All infra ABCs extend `SelectableResource`, implementations register via `@selectable(type_key=...)`, and config uses the plural-key/profile/instance pattern.

## Complete Infra Catalog

| Package | ABC | Config Key | Sync/Async | Default | Implementations |
|---------|-----|------------|------------|---------|-----------------|
| database | `Database` | `databases` | Sync | `memory` | `memory`, `dynamodb`, `postgres` |
| file-store | `FileStore` | `file_stores` | Sync | `memory` | `memory`, `local`, `s3` |
| vectordb | `VectorDB` | `vector_dbs` | Async | `memory` | `memory`, `opensearch` |
| llm | `LLM` | `llms` | Async | `mock` | `mock`, `openai`, `bedrock` |
| llm | `Embeddings` | `embeddings` | Async | `mock` | `mock`, `openai`, `bedrock` |
| message-queue | `Queue` | `queues` | Async | `memory` | `memory`, `sqs` |
| cache | `Cache` | `caches` | Sync | `memory` | `memory` |
| secret-store | `SecretStore` | `secrets` | Sync | `env` | `env`, `aws_secrets_manager` |
| handler | `FunctionRuntime` | `handlers` | Sync | `local` | `local`, `lambda` |
| auditor | `Auditor` | `auditors` | Sync | `noop` | `noop`, `logging`, `cloudwatch` |
| authenticator | `Authenticator` | `authenticators` | Sync | `noop` | `noop`, `mock`, `msentra` |
| authorizer | `Authorizer` | `authorizers` | Async | `noop` | `noop`, `static`, `database` |
| emitter | `Emitter` | `emitters` | Sync | `noop` | `noop`, `logging`, `cloudwatch` |
| telemetry | `Telemetry` | `telemetries` | Sync | `noop` | `noop`, `logging`, `cloudwatch` |
| doc-reader | `DocReader` | `doc_readers` | Async | `mock` | `mock`, `bda` |
| compute | `ComputeResource` | `computes` | IaC only | `local` | `local`, `lambda` |
| state-machine | `StateMachine` | `state_machines` | IaC only | `local` | `local`, `stepfunctions` |

## Key ABC Methods

**Database:** `get(key) -> dict|None`, `put(key, item)`, `delete(key) -> bool`, `query(filters) -> list`, `query_advanced(DatabaseQuery) -> list`

**FileStore:** `put_file(path, data)`, `get_file(path) -> bytes`, `delete_file(path)`, `list_files(dir) -> list[str]`, `file_exists(path) -> bool`, `generate_presigned_url(path)`, `generate_presigned_upload_url(path)`

**VectorDB:** `upsert_docs(docs)`, `search(query) -> list[Doc]`, `search_with_scores(query) -> list[tuple]`, `delete_docs(ids)`, `count() -> int`

**LLM:** `invoke(prompt) -> InvokeResult[str]`, `invoke_structured(prompt, schema) -> InvokeResult[T]`, `invoke_with_messages(messages) -> InvokeResult`, `invoke_with_images(system, human, images) -> InvokeResult`, `get_model_name() -> str`

**Embeddings:** `embed(text) -> list[float]`, `embed_batch(texts) -> list[list[float]]`

**Queue:** `send(body) -> str`, `send_batch(messages) -> list[str]`, `receive(max_messages, wait_time) -> list[Message]`, `delete(message)`, `delete_batch(messages)`

**Cache:** `get(key)`, `set(key, value, ttl)`, `delete(key) -> bool`, `exists(key) -> bool`, `clear()`

**Authenticator:** `authenticate(token) -> AuthIdentity|None`, `is_supported_token(token) -> bool`

**Authorizer:** `authorize(context, permission) -> AuthorizationResult`, `get_permissions_for_principal(context) -> list[Permission]`, `check_role(context, role) -> bool`

## Key Data Types

- `DatabaseItem` — mutable Model base. `@database_item(entity_type, key_field=, PK_pattern=, SK_pattern=)` decorator. Methods: `get_key()`, `get_partition_key()`, `get_sort_key()`
- `DatabaseQuery` — `filters`, `index_name`, `limit`, `offset`, `sort_key`, `sort_direction`, `pk`, `sk_begins_with`. Method: `add_filter(**kwargs)`
- `VectorDocumentModel` — `content: str`, `metadata: dict`. `VectorDBQuery` — `query`, `k`, `threshold`, `filters`
- `ChatMessage` — `role: Literal["system","user","assistant"]`, `content`. `ImageContent` — `data` (base64), `mime_type`
- `InvokeResult[T]` — `content: T`, `token_usage: TokenUsage`, `model_name`
- `Message` — `id`, `body`, `attributes`, `receipt_handle`. `OutgoingMessage` — `body`, `attributes`, `group_id`
- `FileItem` — `file_path`, `content_type`, `size_bytes`

## LLM Class Hierarchy (Intermediate Base Pattern)

```
LLM (ABC) → BaseLangChainLLM (abstract) → OpenAILLM / BedrockLLM
Embeddings (ABC) → BaseLangChainEmbeddings → OpenAIEmbeddings / BedrockEmbeddings
```

## Protocol Mirrors

7 packages export `@runtime_checkable Protocol` mirrors for duck typing: `DatabaseProtocol`, `FileStoreProtocol`, `VectorDBProtocol`, `LLMProtocol`, `EmbeddingsProtocol`, `QueueProtocol`, `SecretStoreProtocol`, `AuthenticatorProtocol`.

## Testing Defaults

In-memory/mock/noop implementations are the testing defaults — zero external deps, deterministic. Use `MaestroApp(config={"infra": {"provider": "local"}})` or `MaestroApp.for_testing()`.
