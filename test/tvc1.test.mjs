// TVC-1: the parts must fit at every gimbal angle and the cut files must be single pieces that match the design.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../scripts/cad/tvc1.mjs';

test('TVC-1: no interference at nine gimbal poses, both vane hands', () => {
  for (const hand of [1, -1]) assert.deepEqual(T.checkFit(T.D.gimbalLimitDeg, hand).issues, []);
});
test('TVC-1: every printed and laser part is one watertight piece', () => {
  for (const p of T.PRINTED) assert.equal(p.build().decompose().length, 1, p.id);
  for (const p of T.LASER()) assert.equal(T.flatSolid(p).decompose().length, 1, p.id);
});
test('TVC-1: every screw hole in the acrylic has at least 1.5 mm of material around it', () => {
  const inside = (pt, poly) => poly.reduce((hit, a, i) => { const b = poly[(i + 1) % poly.length]; return (a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < a[0] + ((pt[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !hit : hit; }, false);
  for (const p of T.LASER()) for (const [x, y, r] of p.holes) for (let k = 0; k < 24; k++) {
    const pt = [x + (r + 1.5) * Math.cos((k * Math.PI) / 12), y + (r + 1.5) * Math.sin((k * Math.PI) / 12)];
    assert.ok(inside(pt, p.outline) && !p.slots.some((s) => inside(pt, s)), `${p.id} hole at ${x.toFixed(1)},${y.toFixed(1)}`);
  }
});
test('TVC-1: the tilted prop stays below the deck and inside the legs', () => {
  const D = T.D, a = (D.gimbalLimitDeg * Math.SQRT2 * Math.PI) / 180, drop = D.pivotZ - D.prop.z;
  const top = D.pivotZ - drop * Math.cos(a) + D.prop.r * Math.sin(a) + D.prop.t / 2;
  const reach = D.prop.r * Math.cos(a) + (drop + D.prop.t / 2) * Math.sin(a);
  assert.ok(D.deck.z - top >= 10, 'deck clearance ' + (D.deck.z - top));
  assert.ok(D.leg.rLeg - reach >= 10, 'leg clearance ' + (D.leg.rLeg - reach));
});

test('TVC V3: no interference at nine gimbal poses; every part is one piece', async () => {
  const V3 = await import('../scripts/cad/tvc3.mjs');
  assert.deepEqual(V3.checkFit().issues, []);
  for (const p of V3.PRINTED) assert.equal(p.build().decompose().length, 1, p.id);
  for (const p of V3.LASER()) assert.equal(V3.flatSolid(p).decompose().length, 1, p.id);
});
test('TVC V3: both tilted props stay clear of the deck zone, the body and the fins', async () => {
  const { D } = await import('../scripts/cad/tvc3.mjs');
  const a = (D.gimbalLimitDeg * Math.SQRT2 * Math.PI) / 180, swing = D.prop.r * Math.sin(a) + D.prop.t / 2;
  assert.ok(D.body.formers[0] - (D.pivotZ + D.prop.off + swing) >= 10, 'body');
  assert.ok(D.prop.off - swing >= 20, 'gimbal deck');
  assert.ok(D.pivotZ - D.prop.off - swing >= 40, 'ground');
  assert.ok(148 - (D.prop.r * Math.cos(a) + (D.prop.off + D.prop.t) * Math.sin(a)) >= 8, 'fins');
});
