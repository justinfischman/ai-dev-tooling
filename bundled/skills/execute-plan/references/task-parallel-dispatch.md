## Parallel readiness

Independent requests with satisfied prerequisites and disjoint write scopes are parallel-ready. Merely listing requests together does not prove concurrent execution. The executing actor selects its supported concurrency mechanism or proceeds sequentially while reporting the limitation.

Before marking a tier ready, check whether any item needs another item's output; move dependents to a later tier. Overlapping writes need reconciled ownership before readiness. Never advance on failed or unsupported completion claims.
