## Security & Git: Always Apply

### No Hardcoded Credentials

NEVER hardcode credentials, API keys, JWT secrets, database passwords, or encryption keys in code. Use environment variables (`os.getenv()` / `process.env`), injected secrets, or IAM/role-based auth. Store local dev secrets in `.env` files (gitignored). Never commit `.env`.

### Authorization Required

ALL API endpoints MUST require authorization EXCEPT: health checks (`/health`, `/ping`) and public docs (`/docs`, `/openapi.json`). Use middleware/decorator pattern — verify JWT or session token before processing any protected request. Test that unauthorized access returns 401.

### No Symlinks in Git

Never commit symlinks to git. They cause CI/CD failures on self-hosted runners and cross-platform issues. Check with `git ls-files -s | grep "^120000"`. Use `.gitignore` to exclude symlinks. Remove committed symlinks with `git rm --cached <path>`.

### Git Best Practices

**Branch naming:** `feature/<desc>`, `fix/<desc>`, `hotfix/<desc>`, `chore/<desc>`, `refactor/<desc>`, `docs/<desc>`

**Commits:** Conventional Commits format — `<type>(<scope>): <summary>` in imperative mood, max 72 chars, focus on WHY not what.

**Never force-push** to `main`/`master` or shared branches. Always commit lock files. Never commit `.env`, secrets, `.DS_Store`, `node_modules/`, `__pycache__/`.
