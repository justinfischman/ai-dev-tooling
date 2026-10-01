<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
IMPACT MAP
Target files: {list}
Change: {description}

AFFECTED: {total_count} files
  direct ({n}):
    - {file_path}: {why affected, what will break}
  transitive ({n}):
    - {file_path}: via {dependency chain}
  tests ({n}):
    - {file_path}: asserts {what may break}

BREAKING CHANGES:
  - {file}: {what breaks and why}
  (none if clean)

UPDATE ORDER:
  1. {file_path} — {what to change}
  2. {file_path} — {what to change}
  ...

RISK: {GREEN | YELLOW | RED}
REASON: {one sentence}
```
