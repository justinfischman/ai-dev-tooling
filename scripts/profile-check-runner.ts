export interface ProfileCheckContext { after(callback: () => unknown): void }
export type ProfileCheck = (context: ProfileCheckContext) => unknown;

/** Recorded native-profile regressions run as CLI validation, with temporary-root cleanup on success and failure. */
export class ProfileCheckSuite {
  private readonly checks: { name: string; run: ProfileCheck }[] = [];
  add(name: string, run: ProfileCheck): void { this.checks.push({ name, run }); }
  async run(): Promise<number> {
    for (const check of this.checks) {
      const cleanups: (() => unknown)[] = [];
      try { await check.run({ after: callback => { cleanups.push(callback); } }); }
      catch (error) { throw new Error(`Profile regression ${check.name}: ${error instanceof Error ? error.message : String(error)}`, { cause: error }); }
      finally { for (const cleanup of cleanups.reverse()) await cleanup(); }
    }
    return this.checks.length;
  }
}
export const profileChecks = new ProfileCheckSuite();
export const profileCheck = (name: string, run: ProfileCheck): void => { profileChecks.add(name, run); };
