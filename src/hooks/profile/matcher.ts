/** A resolved native tool matcher: every tool, or one native expression string. */
export class Matcher {
  private constructor(private readonly expression: string | undefined, private readonly parts: readonly string[]) {}

  static all(): Matcher { return new Matcher(undefined, []); }
  /** `names` are the native tool names the expression was joined from; pass them when the expression is such a join. */
  static of(expression: string, names: readonly string[] = []): Matcher {
    if (!expression) throw new Error('matcher expression must not be empty');
    return new Matcher(expression, [...names]);
  }

  /** The individual native tool names (empty for `all` and for expressions not built from names). */
  names(): readonly string[] { return this.parts; }

  isAll(): boolean { return this.expression === undefined; }
  /** The native expression; empty for `all`, which clients express by omitting or emptying the matcher. */
  text(): string { return this.expression ?? ''; }
}
