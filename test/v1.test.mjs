// V1: no collisions over the gimbal range, gears actually engaged, one-piece parts.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../scripts/cad/v1.mjs';

test('V1: no collisions at 25 gimbal poses and the gear teeth clear each other', () => {
  assert.deepEqual(V.checkFit(8, 4).issues, []);
});
test('V1: both gear pairs are engaged (turning a pinion half a tooth out of step collides)', () => {
  const parts = Object.fromEntries(V.PARTS().map((p) => [p.id, p]));
  for (const [pin, gear] of [['pinion-a', 'cradle'], ['pinion-b', 'ring']]) {
    const { at, axis } = parts[pin].spin, r = [0, 0, 0];
    r['xyz'.indexOf(axis)] = 360 / V.D.gearA.pinion / 2;
    const off = parts[pin].solid.translate(at.map((v) => -v)).rotate(r).translate(at);
    assert.ok(off.intersect(parts[gear].solid).volume() > 10, pin);
  }
});
test('V1: every printed part and plate is one piece; printed parts fit a 220 mm bed', () => {
  for (const p of V.PRINTED) {
    const s = p.build(), b = s.boundingBox();
    assert.equal(s.decompose().length, 1, p.id);
    assert.ok(Math.max(...b.max.map((v, i) => v - b.min[i])) <= 220, p.id);
  }
  for (const p of V.LASER()) assert.equal(V.flatSolid(p).decompose().length, 1, p.id);
});
