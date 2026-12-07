import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../scripts/cad/mech.mjs';
import { vehicle } from '../scripts/cad/vehicle.mjs';
import { TEXT } from '../scripts/cad/mech-text.mjs';

for (const id of Object.keys(M.INFO)) {
  test(`${id}: printed parts are single bodies`, () => {
    for (const p of M.INFO[id].build().parts.filter((q) => q.printed)) assert.equal(p.solid.decompose().length, 1, p.id);
  });
  test(`${id}: nothing collides over the tilt range and the linkage closes`, () => {
    const r = M.check(id, 8);
    assert.deepEqual(r.issues, {});
    assert.ok(r.linkError < 0.01);
    assert.ok(r.travel.every((v) => v > 4 && v < 60), `servo travel ${r.travel}`);
  });
  test(`${id}: saved servo table matches the CAD`, () => {
    const info = JSON.parse(readFileSync(new URL(`../hardware/gimbals/${TEXT[id].gimbal}/parts.json`, import.meta.url)));
    const m = M.INFO[id].build();
    info.table.grid.forEach((ax, i) => info.table.grid.forEach((ay, j) => M.servoDegrees(m, ax, ay).forEach((v, k) => assert.ok(Math.abs(v - info.table.servo[i][j][k]) < 0.01))));
  });
  test(`${id} vehicle: no collisions over the tilt range, parts valid`, () => {
    const v = vehicle(id);
    for (const p of v.parts) assert.ok(p.solid.volume() > 1, p.id);
    assert.deepEqual(M.check(v, 8).issues, {});
  });
}
