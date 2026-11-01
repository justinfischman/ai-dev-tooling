import { main } from '../../src/cli.js';
import { lifecycleProfiles } from './profile-variants.js';

main(process.argv.slice(2), lifecycleProfiles()).catch((error: unknown) => {
  console.error(`ai-dev-tooling: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
