---
name: Factory Pattern Libraries
description: Reference for using factory pattern when creating database, storage, or external service clients — centralizes configuration and enables swappable backends.
---

# Factory Pattern for Libraries

Use factory methods or factory classes to create infrastructure clients instead of direct instantiation:
- Database clients (SQL, NoSQL, key-value stores)
- File/storage clients (cloud, local)
- External API clients

## Principle

**Prefer factory creation over direct instantiation.** Factories centralize configuration, hide implementation details, and enable swappable backends.

## Examples

**Good:**
```python
from myapp.database import DatabaseFactory
from myapp.storage import StorageFactory

db = DatabaseFactory.create("postgres", connection_string=config.db_url)
store = StorageFactory.create("s3", bucket=config.bucket_name)
```

**Bad:**
```python
# Direct instantiation — tight coupling
import psycopg2
conn = psycopg2.connect(...)

import boto3
s3 = boto3.client("s3")
```

## Factory Implementation

```python
from abc import ABC, abstractmethod

class Storage(ABC):
    @abstractmethod
    def save(self, key: str, data: bytes) -> None: ...

class StorageFactory:
    _registry: dict[str, type[Storage]] = {}

    @classmethod
    def register(cls, name: str, impl: type[Storage]) -> None:
        cls._registry[name] = impl

    @classmethod
    def create(cls, name: str, **kwargs: object) -> Storage:
        if name not in cls._registry:
            raise ValueError(f"Unknown storage type: {name}")
        return cls._registry[name](**kwargs)
```

## Export Discipline

Concrete implementations (e.g., `PostgresDatabase`, `S3Storage`) should **not** be the primary export of their packages. Export the abstract interface and factory:

- `from myapp.database import *` → gives `Database`, `DatabaseFactory`, models — not `PostgresDatabase`
- Factory return types must use the abstract interface: `StorageFactory.create() -> Storage`
- Direct imports of concrete types are acceptable in tests and type annotations

## Benefits

- Loose coupling — services depend on abstract `Storage`, not `S3Storage`
- Easy to mock in tests
- Swappable implementations via configuration
- Consistent interface across all backends
