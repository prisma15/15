import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCoverCrop, computeFlapProfile } from './envelopeMath';

test('computeCoverCrop preserves aspect ratio for wide and tall images', () => {
  const wide = computeCoverCrop(1920, 1080, 1024, 1024);
  assert.equal(Math.round(wide.sw), 1080);
  assert.equal(wide.sh, 1080);
  assert.equal(Math.round(wide.sx), 420);

  const tallTop = computeCoverCrop(1000, 2000, 1000, 500, 0);
  assert.equal(tallTop.sy, 0);
  assert.equal(tallTop.sh, 500);

  const tallBottom = computeCoverCrop(1000, 2000, 1000, 500, 1);
  assert.equal(tallBottom.sy, 1500);
});

test('computeFlapProfile starts at closed hinge and unfolds smoothly when opened', () => {
  const closed = computeFlapProfile(0, 40, 0.648, 0.0115);
  assert.equal(closed.y[0], 1.08);
  assert.ok(closed.y[40] < closed.y[0], 'closed flap tip hangs downward');

  const opened = computeFlapProfile(Math.PI * 1.05, 40, 0.648, 0.0115);
  assert.ok(opened.y[40] > opened.y[0], 'open flap tip extends upward');
});
