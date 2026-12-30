import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveWithTimeout } from './preloader.ts';

test('resolveWithTimeout returns resolved value when promise finishes before budget', async () => {
  const fast = Promise.resolve('ready');
  const result = await resolveWithTimeout(fast, 500, 'fallback');
  assert.equal(result.value, 'ready');
  assert.equal(result.timedOut, false);
});

test('resolveWithTimeout returns fallback and marks timedOut when budget expires', async () => {
  const slow = new Promise<string>((resolve) => {
    setTimeout(() => resolve('late'), 200);
  });
  const result = await resolveWithTimeout(slow, 20, 'fallback');
  assert.equal(result.value, 'fallback');
  assert.equal(result.timedOut, true);
});

test('resolveWithTimeout gracefully resolves fallback on rejected promise', async () => {
  const failing = Promise.reject(new Error('network error'));
  const result = await resolveWithTimeout(failing, 500, null);
  assert.equal(result.value, null);
  assert.equal(result.timedOut, false);
});
