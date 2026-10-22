/** Says which command line a client registers to start the portable runner installed under a hook's resource root. */
export interface RunnerLocator {
  /** `resourceRoot` is the absolute installed location of the hook's resources. */
  commandFor(resourceRoot: string): string;
}

const UNSAFE = /["`$%\r\n\0]/;

/** `node "<resourceRoot>/<runnerFile>"`; the quoted path is the only user-influenced text, so unsafe characters are refused. */
export class ResourceRunnerLocator implements RunnerLocator {
  constructor(private readonly runnerFile: string = 'runner/run.js') {}

  commandFor(resourceRoot: string): string {
    const runner = `${resourceRoot.replace(/\/+$/, '')}/${this.runnerFile}`;
    if (UNSAFE.test(runner)) throw new Error(`runner path contains characters that cannot be quoted safely: ${runner}`);
    return `node "${runner}"`;
  }
}
