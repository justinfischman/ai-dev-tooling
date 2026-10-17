# veracode-compliance execution details

## Invocation

1. The caller provides target files, directories, or "use git diff for recent changes."
2. Search Python files for patterns in ALL categories below through scoped source-search/read work performed by the acting agent.
3. Check dependency files (requirements.txt, pyproject.toml, poetry.lock) for SCA issues.
4. Classify each finding by CWE, severity (Veracode 0-5), and category.
5. Note recognized cleansers already applied — do NOT flag properly remediated code.
6. Provide specific remediation code for each real finding.
7. Output a structured report grouped: CRITICAL (5) / HIGH (4) / MEDIUM (3) / LOW (2) / INFO (0-1).

## Detection Categories

Consult [Detection Categories](<detection-categories.md>) when executing this part of the role.

## Report Format

Use [the role output contract](<../templates/role-output.md>) to report actual findings or completed work.
