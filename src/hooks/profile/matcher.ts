/** A resolved native tool matcher: every tool, or one native expression string. */
export class Matcher {
  private constructor(private readonly expression: string | undefined) {}

  static all(): Matcher { return new Matcher(undefined); }
  static of(expression: string): Matcher {
    if (!expression) throw new Error('matcher expression must not be empty');
    return new Matcher(expression);
  }

  isAll(): boolean { return this.expression === undefined; }
  /** The native expression; empty for `all`, which clients express by omitting or emptying the matcher. */
  text(): string { return this.expression ?? ''; }
}
