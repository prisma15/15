import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCountdown } from './countdown';

test('computeCountdown breaks down days, hours, minutes, and seconds with zero padding', () => {
  const target = Date.UTC(2027, 0, 17, 1, 0, 0);
  const now = target - ((3 * 86400 + 4 * 3600 + 5 * 60 + 9) * 1000);
  const result = computeCountdown(target, now);

  assert.deepEqual(result, {
    days: '03',
    hours: '04',
    minutes: '05',
    seconds: '09',
    isPast: false,
  });
});

test('computeCountdown returns zeros and isPast=true once event time passes', () => {
  const target = 1_000_000;
  assert.deepEqual(computeCountdown(target, target), {
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    isPast: true,
  });
  assert.deepEqual(computeCountdown(target, target + 5000), {
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    isPast: true,
  });
});
