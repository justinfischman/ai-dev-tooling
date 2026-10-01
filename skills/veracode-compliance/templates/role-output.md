<!-- Portable skill; edit this capsule directly. -->

# Role output contract

```
VERACODE COMPLIANCE REPORT
==========================
Files scanned: {count}
Findings: {count} ({critical} critical, {high} high, {medium} medium, {low} low)

CRITICAL (Severity 5)
---------------------
[CWE-78] {file}:{line} — OS command injection via subprocess(shell=True)
  Remediation: Use subprocess.run([cmd, arg1, arg2]) without shell=True

HIGH (Severity 4)
-----------------
...

MEDIUM (Severity 3)
-------------------
...

LOW (Severity 2) / INFO (Severity 0-1)
---------------------------------------
...

PASSED CHECKS (cleansers detected)
-----------------------------------
{file}:{line} — CWE-80 mitigated by html.escape()
```

Always search exhaustively. A missed finding in a real Veracode scan costs the team days; a false positive costs seconds to dismiss. Err on the side of flagging.
