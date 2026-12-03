// V2: nothing may collide at any gimbal pose, the linkage must stay reachable with modest servo travel, every printed part is one piece.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../scripts/cad/v2.mjs';

test('V2: no collisions at nine poses, pushrods reach, servos stay within 15 degrees', () => {
  const r = V.checkFit();
  assert.deepEqual(r.issues, []);
  assert.ok(r.maxServoDeg > 10 && r.maxServoDeg < 15, 'servo travel ' + r.maxServoDeg);
});
test('V2: every printed part and plate is one piece and fits a 220 mm bed', () => {
  for (const p of V.PRINTED) {
    const s = p.build();
    assert.equal(s.decompose().length, 1, p.id);
    const b = s.boundingBox();
    assert.ok(Math.max(...b.max.map((v, i) => v - b.min[i])) <= 220, p.id);
  }
  for (const p of V.LASER()) assert.equal(V.flatSolid(p).decompose().length, 1, p.id);
});
test('V2: rod lengths in the guide match the CAD', async () => {
  const { readFileSync } = await import('node:fs');
  const doc = readFileSync(new URL('../docs/v2/README.md', import.meta.url), 'utf8');
  for (const r of V.ROD_LIST()) assert.ok(doc.includes(`| ${r.length} mm | 4 |`), r.name + ' ' + r.length);
});
