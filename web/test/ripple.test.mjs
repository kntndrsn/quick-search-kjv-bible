import assert from 'node:assert/strict';
import test from 'node:test';
import { installRipples, rippleGeometry } from '../src/ripple.js';

test('ripples grow like Compose: from 30% of the larger side at the press point to cover the corners', () => {
  const { radius, startScale, dx, dy } = rippleGeometry(44, 44, 11, 33);
  assert.equal(radius, Math.hypot(44, 44) / 2 + 10);
  assert.ok(Math.abs(startScale * radius - 44 * 0.3) < 1e-9);
  assert.deepEqual([dx, dy], [-11, 11]);
  const wide = rippleGeometry(700, 52, 700, 0);
  assert.ok(wide.radius >= Math.hypot(350, 26), 'the full ripple reaches every corner');
  assert.ok(wide.startScale < 1);
});

test('reduced motion shows the press layer without movement', () => {
  const { startScale, dx, dy } = rippleGeometry(44, 44, 0, 0, true);
  assert.deepEqual([startScale, dx, dy], [1, 0, 0]);
});

test('ripples are skipped where animations are unavailable', () => {
  let listened = false;
  assert.doesNotThrow(() => installRipples({ defaultView: {}, addEventListener() { listened = true; } }));
  assert.equal(listened, false);
});
