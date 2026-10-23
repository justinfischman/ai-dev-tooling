# ADR-0016: Per-harness install state and composed AGENTS.md block

- **Status:** Accepted
- **Date:** 2026-10-23
- **Authors:** Justin Fischman

---

## Context and Problem Statement

An install root holds one `.ai-dev-tooling/state.yaml` with a single `harness`. Installing a second harness fails with `Directory is managed for <harness>; use a separate directory`, although every
harness already writes to its own paths (`.claude/`, `.codex/`, `.agents/skills/`, `.opencode/`) and its own merged files (`.mcp.json`, `.codex/config.toml`, `opencode.json`).
The only output two harnesses share is the managed `AGENTS.md` block (codex and opencode both write it). [ADR-0007](0007-installation-scopes-and-artifact-connect.md) fixed the single-state layout.

Measured on 2026-10-23 with the 17 bundled non-path-scoped rules: the block holds full rule bodies, 8825 bytes (about 2.2k tokens) on codex and 8827 on opencode. The two differ only in a
rewritten link, so they are not byte-identical. Opencode with all 34 bundled rules is 13458 bytes (about 3.4k tokens).

## Decision

- **State per harness.** `.ai-dev-tooling/state/<harness>.yaml`, schemaVersion 4. The harness is the file key and stays in the file. `profileDigest`, `roots`, `items`, `outputs`, `mode` and `scope` are unchanged.
  `readInstallation(root, harness)` reads one state; a new listing function reads all of them.
- **Lock and journal stay per root** (`.ai-dev-tooling/lock`, `.ai-dev-tooling/journal.json`). Writes from different harnesses serialize; `recover` is unchanged.
- **Cross-state ownership.** Planning reads every state in the root. A path or config entry owned by another state is a conflict, except sections of the composed block.
- **Composed `AGENTS.md` block.** One begin/end marker pair stays. Inside it each rule is a section introduced by the one-line delimiter `<!--adt-->` (about 11 bytes per rule), keyed by rule name, sorted by name, with the full body. A rule that two harnesses install appears once;
  the primary contributor (first harness by sorted name) renders and refreshes a shared section, so install order does not change the output, and a non-primary update keeps the text on disk and gets a note. Each state records per-rule `{name, digest}` it contributes instead of the whole block text. Removing a harness removes only the rule
  sections no remaining state lists. An edited section is a conflict for every harness that lists it. The block is rebuilt from the union of states, so it does not grow when a second harness is added.
- **Harness inference.** `status`, `update`, `remove`, `connect` and `disconnect` infer the harness when exactly one state exists, only with `--home`; with `--target` or `--scope` `--harness` is required. `status` with several states lists all of them (`installations`).
- **Empty state.** A state file whose items are all removed is deleted.
- **CLI.** `plan`, `validate` and `disconnect` become deprecated aliases of `install --dry-run`, `list` and `remove --all`; `--home` is rejected by commands that do not use an install root.
- **Migration.** A legacy `state.yaml` is moved to `state/<harness>.yaml` in the transaction that writes the new state. If the legacy harness differs from the one being installed, the install refuses with a message
  that names the legacy harness.

## Consequences

- Several harnesses coexist in one project and are added, updated and removed independently.
- Older binaries do not read `state/` and would treat managed files as unmanaged; the schema bump and migration contain this.
- The composed block is the largest new logic. A section's digest is checked against the text on disk for every state that lists it; a non-primary harness's slightly different rendering is not written, so one rendering (the primary's) is the section text.
- This supersedes the single-state part of ADR-0007 (the two install modes and ownership rules remain).
- Accepted 2026-10-23 after the claude-code plus codex pilot, an independent review and an end-to-end run with all three harnesses in one root.
