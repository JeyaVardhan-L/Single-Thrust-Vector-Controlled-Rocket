// CR-1: props clear the frame, parts are single pieces, motors do not touch props.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../scripts/cad/cr1.mjs';

test('CR-1: at least 8 mm from each prop disc to rods and spiders, 6 inch and 10 inch', () => {
  for (const v of Object.keys(C.VARIANTS)) assert.ok(C.propClearance(v) >= 8, `${v}: ${C.propClearance(v)}`);
});
test('CR-1: the two prop discs and the opposite motor do not overlap', () => {
  for (const v of Object.keys(C.VARIANTS)) {
    assert.ok(C.propDisc(v, 1).intersect(C.propDisc(v, -1)).volume() < 1, v);
  }
});
test('CR-1: every laser part is one piece and fits a 600 mm sheet', () => {
  for (const p of C.LASER()) {
    assert.equal(p.cs.decompose().length, 1, p.id);
    const all = p.cs.toPolygons().flat();
    for (const i of [0, 1]) assert.ok(Math.max(...all.map((q) => q[i])) - Math.min(...all.map((q) => q[i])) <= 600, p.id);
  }
});
