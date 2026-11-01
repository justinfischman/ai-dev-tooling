import { profileCheck as test } from '../profile-check-runner.js';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDotenvAccess } from '../../bundled/hooks/block-dotenv-reads/scripts/guard.js';
import { loadHarness } from '../../src/lib/harness.js';
import { render } from '../../src/lib/render.js';
import { select } from '../../src/lib/selection.js';
import { loadSource } from '../../src/lib/source.js';

type Input = Parameters<typeof findDotenvAccess>[0];
const bundled = fileURLToPath(new URL('../../../bundled/', import.meta.url));

for (const name of ['claude-code', 'codex', 'opencode']) test(`${name}: the bundled hook renders with its runner, a resolved handler path and a registration`, async () => {
  const profile = await loadHarness(name);
  const projection = render(select(await loadSource(bundled), ['hook:block-dotenv-reads']), profile, '/dest');
  const config = projection.files.find(file => file.path.endsWith('/runner/hook.json'));
  assert.ok(config);
  const parsed = JSON.parse(config.bytes.toString('utf8')) as { hookId: string; handler: { args: string[]; onError: string } };
  assert.equal(parsed.hookId, 'hook:block-dotenv-reads');
  assert.equal(parsed.handler.onError, 'deny');
  assert.match(parsed.handler.args[0], /^\/dest\/.+\/scripts\/guard\.js$/);
  assert.ok(projection.files.some(file => file.path.endsWith('/scripts/guard.js')));
  assert.ok(projection.configs.length > 0 || projection.files.some(file => file.path.includes('plugins/')));
});

