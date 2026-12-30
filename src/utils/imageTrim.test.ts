import assert from 'node:assert/strict';
import test from 'node:test';
import { findOpaqueBounds } from './imageTrim.ts';

test('findOpaqueBounds trims large transparent padding around centered cutout', () => {
  const width = 100;
  const height = 100;
  const rgba = new Uint8ClampedArray(width * height * 4);

  // Paint an opaque 40x50 subject from (30, 25) to (69, 74)
  for (let y = 25; y < 75; y++) {
    for (let x = 30; x < 70; x++) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 255;
      rgba[idx + 1] = 200;
      rgba[idx + 2] = 210;
      rgba[idx + 3] = 255;
    }
  }

  const bounds = findOpaqueBounds(rgba, width, height);
  assert.equal(bounds.shouldTrim, true);
  assert.equal(bounds.x, 29);
  assert.equal(bounds.y, 24);
  assert.equal(bounds.width, 42);
  assert.equal(bounds.height, 52);
});

test('findOpaqueBounds skips trimming for fully opaque photos', () => {
  const width = 40;
  const height = 40;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < rgba.length; i += 4) {
    rgba[i] = 255;
  }

  const bounds = findOpaqueBounds(rgba, width, height);
  assert.equal(bounds.shouldTrim, false);
  assert.equal(bounds.x, 0);
  assert.equal(bounds.y, 0);
  assert.equal(bounds.width, 40);
  assert.equal(bounds.height, 40);
});

test('findOpaqueBounds handles fully transparent images safely', () => {
  const rgba = new Uint8ClampedArray(20 * 20 * 4);
  const bounds = findOpaqueBounds(rgba, 20, 20);
  assert.equal(bounds.shouldTrim, false);
  assert.equal(bounds.width, 20);
  assert.equal(bounds.height, 20);
});
