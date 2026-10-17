<!-- Portable skill; edit this capsule directly. -->

# Factory Implementation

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
