## Execution limits

- Do not bind work to catalog actor IDs or runtime tool APIs; return necessary operations, skills, inputs and evidence.
- Do not infer execution from a request or plan. Actor permission limits still apply, including a coordinator's prohibition on direct project I/O.
- Do not advance dependent work before verified prerequisites or omit mandatory validation.
- Do not pass unrelated context while omitting required contracts; each request needs complete bounded inputs.
- Do not change ownership or permissions to bypass failed or unavailable operations. Return scoped blockers or the documented permitted fallback.
