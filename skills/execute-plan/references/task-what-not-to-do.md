## What NOT to Do

- **Do NOT call `write`, `edit`, or `bash` directly** — they are pass-through tools for child agents only
- Do NOT write any code yourself — dispatch `write-code`
- Do NOT run shell commands yourself — dispatch `validate` for verification
- Do NOT send one agent per response when agents can run in the same response
- Do NOT pass the full plan to every agent — each agent gets only its specific step's context



