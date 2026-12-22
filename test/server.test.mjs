import assert from 'node:assert/strict';
import { test } from 'node:test';

test('importing and calling it on a server does nothing and does not throw', async () => {
  const { auto, hit, isReduced, kerthunk } = await import('../dist/index.js');
  assert.equal(typeof kerthunk('.buy', 'send'), 'function');
  assert.equal(typeof auto(), 'function');
  assert.equal(isReduced(), false);
  await hit(null, 'send').finished;
});
