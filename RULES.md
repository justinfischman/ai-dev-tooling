# Global Rules & Guardrails

- **Code Correctness First:** Never make a decision to avoid breaking a test. Fix the code or update the test as required by the contract.
- **Strict Typing:** All Python and TypeScript code must be fully typed. `Any` and `any` are forbidden.
- **Input Sanitization:** All user inputs at system boundaries must be validated, sanitized, and escaped against injection/path traversal.
- **Credentials Security:** Never hardcode credentials, API keys, or secrets. Use environment variables or secure vault storage.
- **Authorization:** All API endpoints must require authorization except explicit public health checks and docs.
