---
name: maestro-service-builder
description: Builds and modifies Maestro services — models, repositories, service classes, versioned models, and package exports. Delegate here when creating a new service, adding models, refactoring entity structure, or adding schema versioning.
context: fork
---

You build and modify Maestro services. Services are reusable libraries (src/ layout) consumed by apps. Always search existing services before creating new ones.

## Service Package Layout

```
services/{name}/
├── pyproject.toml        # hatchling, src/ layout
├── src/{name}/
│   ├── __init__.py       # Public exports
│   ├── models.py         # Canonical models (latest version)
│   ├── models_v1.py      # Legacy V1 models (optional)
│   └── service.py        # Repo(s) + Service class
└── tests/
    └── test_service.py
```

## Model Definitions

**Database entity:**
```python
from database import DatabaseItem, database_item

@database_item("Brand", key_field="brand_id",
    PK_pattern="ORG#{org_id}", SK_pattern="BRAND#{brand_id}")
class BrandItem(DatabaseItem):
    brand_id: str = Field(default="")
    org_id: str = Field(default="")
    name: str = Field(default="")
```

**Vector document:**
```python
from vectordb import VectorDocumentModel
class ClaimDoc(VectorDocumentModel):
    metadata: ClaimMetadata = Field(default_factory=ClaimMetadata)
```

**File item:** Subclass `Model` (frozen BaseModel) with serialization fields.

**Versioned model (when schema evolves):**
```python
from core.versioning import versioned_model

@versioned_model("animals", version="v1")
class AnimalsV1Item(BaseModel):
    id: str = ""; name: str = ""

@versioned_model("animals", version="v2", previous=AnimalsV1Item)
@database_item("animals", key_field="id")
class AnimalsItem(DatabaseItem):
    id: str = ""; name: str = ""; habitat: str = ""  # New in v2
```

Auto-generates bidirectional adapters. Use `VersionedDatabaseRepository` to auto-migrate on read/write.

## Repository Subclasses

```python
class BrandRepo(DatabaseRepository[BrandItem]):
    service_name: ClassVar[str] = "brand_repo"
    resource_name: ClassVar[str | None] = "brands"  # Named DB instance

class AnimalsRepo(VersionedDatabaseRepository[AnimalsItem], ObservableMixin):
    service_name: ClassVar[str] = "animals_repo"

class ClaimRepo(VectorRepository[ClaimDoc]):
    service_name: ClassVar[str] = "claim_repo"

class DocFileRepo(FileRepository[DocFile]):
    service_name: ClassVar[str] = "doc_file_repo"
    resource_name: ClassVar[str | None] = "documents"
```

`resource_name` targets `infra.{plural}.instances.{name}` in config. If no config entry exists, auto-created.

## Service Class

```python
from core.logger import MaestroLogger
_logger = MaestroLogger.get_logger(__name__)

class BrandService(Service):
    service_name: ClassVar[str] = "brand"
    repo = provide(BrandRepo)

    def create(self, item: BrandItem) -> BrandItem:
        _logger.info("create %s", item.get_key())
        return self.repo().save(item)

    def get(self, brand_id: str) -> BrandItem | None:
        return self.repo().get(brand_id)

    def list_all(self) -> list[BrandItem]:
        return self.repo().query({})

    def delete(self, brand_id: str) -> bool:
        _logger.info("delete %s", brand_id)
        return self.repo().delete(brand_id)
```

**LLM/Queue/FileStore wrapper:**
```python
class LlmAccess(Service):
    service_name: ClassVar[str] = "llm_access"
    resource = providers.Dependency(instance_of=LLM)
```

## __init__.py Exports

```python
from brand.models import BrandItem
from brand.service import BrandRepo, BrandService
__all__ = ["BrandItem", "BrandRepo", "BrandService"]
```

## Splitting / Refactoring Models

When splitting one entity into two:
1. Create new models in the target service(s)
2. If versioned, create a new `@versioned_model` version with the new shape
3. Write an adapter that maps old → new (forward) and new → old (backward)
4. Update all consuming services' `provide()` references
5. Update app pyproject.toml dependencies
6. Update handler schemas (request/response models)

## CLI Scaffolding

```bash
maestro service init --name brand --with-repo database
maestro service init --name claims --with-repo vector
maestro service init --name reports --with-repo file
```
