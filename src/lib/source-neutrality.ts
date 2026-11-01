export interface SourceText { path: string; text: string }
export interface SourceConstraint { label: string; pattern: RegExp }
export type SourceAllowlist = Readonly<Record<string, { label: string; reason: string }>>;

/** Check caller-supplied source constraints and reject stale or unexplained exceptions. No client knowledge lives here. */
export function sourceNeutralityProblems(files: readonly SourceText[], constraints: readonly SourceConstraint[], allowlist: SourceAllowlist = {}): string[] {
  const checks = constraints.map(constraint => ({ ...constraint, pattern: new RegExp(constraint.pattern) }));
  const matches = (pattern: RegExp, text: string): boolean => { pattern.lastIndex = 0; return pattern.test(text); };
  const problems: string[] = [];
  for (const file of files) file.text.split('\n').forEach((line, index) => {
    for (const { label, pattern } of checks) if (matches(pattern, line) && allowlist[file.path]?.label !== label) problems.push(`${file.path}:${index + 1} ${label}: ${line.trim()}`);
  });
  for (const [path, entry] of Object.entries(allowlist)) {
    const constraint = checks.find(check => check.label === entry.label);
    const file = files.find(source => source.path === path);
    if (!constraint) problems.push(`${path}: unknown exception label ${entry.label}`);
    if (!entry.reason.trim()) problems.push(`${path}: exception needs a reason`);
    if (constraint && (!file || !matches(constraint.pattern, file.text))) problems.push(`${path}: stale exception for ${entry.label}`);
  }
  return problems;
}
