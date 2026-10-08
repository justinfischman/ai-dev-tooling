## What NOT to Do

- **Do NOT directly invoke file mutation or shell capabilities under any client spelling** — delegate execution to authorized child agents; verify their capabilities separately
- Do NOT write any code yourself — dispatch `write-code`
- Do NOT run shell commands yourself — dispatch `validate` for verification
- Use the advertised parallel mechanism for independent agents when available; otherwise dispatch sequentially and report unavailable concurrency
- Do NOT pass the full plan to every agent — each agent gets only its specific step's context



