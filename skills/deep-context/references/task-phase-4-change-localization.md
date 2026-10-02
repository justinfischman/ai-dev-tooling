## Phase 4: Change Localization

Using all gathered data (do NOT spawn more agents here — synthesize from Phase 1-3 outputs):

For each file that needs modification, record:
- **File path**: exact path
- **What exists**: current structure (from Explore output)
- **What needs to change**: specific modification required by the goal
- **Why**: traced from dependency relationships or pattern requirements
- **Order**: which changes must come first (deepest dependency first)

Identify ripple effects: interface changes → all implementations; new imports → barrel files; new entity fields → consumer files.

---

