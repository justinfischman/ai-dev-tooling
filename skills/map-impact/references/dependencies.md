<!-- Portable skill; edit this capsule directly. -->

# Supporting workflows and roles

Load only the definition needed for the active step. These are prompt definitions, not installed native agent APIs.

- [search-code](agents/search-code.md): Searches the codebase for patterns, symbol names, import paths, or text using grep and find. Returns matches with file path, line number, and surrounding context. Use to locate where something is used, defined, or referenced. Single-tool agent: Bash only.
- [trace-dependencies](agents/trace-dependencies.md): Traces all import and dependency relationships for a given file or symbol — downstream (what it imports) and upstream (who imports it). Returns full import chains with consumer counts and load-bearing symbols. Use before any change to understand blast radius and ordering constraints.
