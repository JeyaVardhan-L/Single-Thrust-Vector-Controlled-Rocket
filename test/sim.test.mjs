// Run with: npm test   (Node >= 18, no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate, PRESETS } from '../src/sim/attitude.js';
import { ROCKET, GEAR_RATIO } from '../src/data/spec.js';

test('rocket preset is stable, settles quickly and rejects a disturbance', () => {
  const r = simulate({ ...PRESETS.rocket });
  assert.equal(r.metrics.stable, true);
  assert.ok(r.metrics.settleTime < 1.0, `settle ${r.metrics.settleTime}`);
  assert.ok(r.metrics.overshootPct < 30, `overshoot ${r.metrics.overshootPct}`);
  assert.ok(r.metrics.peakDisturbanceDeg < 4, `disturbance ${r.metrics.peakDisturbanceDeg}`);
});

test('excess gain with latency goes unstable (why you tune from low gains)', () => {
  const r = simulate({ ...PRESETS.rocket, pid: { kp: 3.0, ki: 0, kd: 0.0 }, delay: 0.03, duration: 3 });
  assert.equal(r.metrics.stable, false);
});

test('simulation is deterministic for a given seed', () => {
  const a = simulate({ ...PRESETS.rocket, seed: 7 });
  const b = simulate({ ...PRESETS.rocket, seed: 7 });
  assert.deepEqual(a.theta, b.theta);
});

test('spec: gimbal gear ratio is 2:1 and servo travel fits a standard servo', () => {
  assert.equal(GEAR_RATIO, 2);
  assert.ok(ROCKET.gimbalRangeDeg * GEAR_RATIO <= 30, 'servo travel +-14 deg is well inside +-60');
});
