import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../scripts/cad/v1.mjs';

test('V1: no collisions at nine gimbal poses and every part is one piece', () => {
  assert.deepEqual(V.checkFit().issues, []);
  for (const p of V.PRINTED) assert.equal(p.build().decompose().length, 1, p.id);
  for (const p of V.LASER()) assert.equal(V.flatSolid(p).decompose().length, 1, p.id);
});
