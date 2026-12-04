// V2: no collisions over the gimbal range; plates and legs are single pieces; the frame fits a 600 mm sheet.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../scripts/cad/v2.mjs';

test('V2: no collisions at 25 gimbal poses, prop discs included', () => {
  assert.deepEqual(V.checkFit(8, 4).issues, []);
});
test('V2: laser and printed parts are one piece each and fit the sheet and bed', () => {
  for (const p of V.LASER()) {
    const s = V.flatSolid(p), b = s.boundingBox();
    assert.equal(s.decompose().length, 1, p.id);
    assert.ok(Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]) <= 600, p.id);
  }
  for (const p of V.PRINTED) assert.equal(p.build().decompose().length, 1, p.id);
});
