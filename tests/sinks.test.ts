import test from 'node:test';
import assert from 'node:assert/strict';
import { FileSink } from '../src/lib/sinks.js';
import type { OutputFile } from '../src/types.js';

test('file sink rejects duplicate targets, installer metadata and directory clashes', () => {
  const files: OutputFile[] = [];
  const sink = new FileSink(files);
  sink.add('a/b.md', Buffer.from('x'));
  assert.throws(() => sink.add('a/b.md', Buffer.from('y')), /^Error: Harness output collision: a\/b\.md$/);
  assert.throws(() => sink.add('.ai-dev-tooling/state.json', Buffer.from('y')), /Harness output overlaps installer metadata/);
  assert.throws(() => sink.checkDirectories(['a/b.md']), /Harness directory collision: a\/b\.md/);
  assert.throws(() => sink.checkDirectories(['.ai-dev-tooling/x']), /Harness directory collision: \.ai-dev-tooling\/x/);
  sink.checkDirectories(['a']);
  assert.equal(files.length, 1);
});
