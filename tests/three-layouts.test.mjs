import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ringRadius,
  ringLayout,
  ringStep,
  frontIndexForRotation,
  rotationForIndex,
} from '../src/lib/features/ring-layout.ts';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('ringRadius grows with photo count and respects the minimum', () => {
  assert.equal(ringRadius(0), 2.6);
  assert.equal(ringRadius(2), 2.6);
  assert.ok(ringRadius(40) > ringRadius(20));
});

test('ringLayout spaces slots evenly on the circle, facing outward', () => {
  const r = 4;
  const slots = ringLayout(4, r);
  assert.equal(slots.length, 4);
  close(slots[0].x, 0);
  close(slots[0].z, r);
  close(slots[1].x, r);
  close(slots[1].z, 0);
  close(slots[2].z, -r);
  for (const s of slots) {
    close(Math.hypot(s.x, s.z), r);
    assert.equal(s.rotationY, s.angle);
  }
  assert.deepEqual(ringLayout(0, r), []);
});

test('frontIndexForRotation / rotationForIndex round-trip', () => {
  const n = 7;
  const current = 3 * Math.PI * 2 + 0.2;
  for (let i = 0; i < n; i++) {
    const rot = rotationForIndex(i, n, current);
    assert.equal(frontIndexForRotation(rot, n), i);
    assert.ok(Math.abs(rot - current) <= Math.PI + 1e-9);
  }
  assert.equal(frontIndexForRotation(0, 5), 0);
  assert.equal(frontIndexForRotation(-ringStep(5), 5), 1);
  assert.equal(frontIndexForRotation(ringStep(5), 5), 4);
  assert.equal(frontIndexForRotation(0, 0), -1);
});
