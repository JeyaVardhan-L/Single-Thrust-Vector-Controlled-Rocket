// Every build passes its design checks, and the saved print files and data still match the CAD.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { summarise, toSTL, toPrint } from '../scripts/cad/lib.mjs';
import { BUILDS } from '../scripts/cad/builds.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p));

/** Every undirected edge of the triangle soup is shared by an even number of triangles (closed surface). */
function isClosed(buf) {
  const key = (o) => [0, 1, 2].map((c) => buf.readFloatLE(o + c * 4).toFixed(3)).join(',');
  const edges = new Map();
  for (let t = 0; t < buf.readUInt32LE(80); t++) {
    const v = [0, 1, 2].map((k) => key(84 + t * 50 + 12 + k * 12));
    for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], e = a < b ? a + '|' + b : b + '|' + a; edges.set(e, (edges.get(e) || 0) + 1); }
  }
  return [...edges.values()].every((c) => c % 2 === 0);
}

for (const b of BUILDS) {
  const parts = b.parts();
  const info = JSON.parse(read(`hardware/${b.id}/parts.json`));

  test(`${b.id}: passes its design checks over the whole tilt range`, () => {
    const { failures, numbers } = b.check(parts);
    assert.deepEqual(failures, []);
    assert.deepEqual(numbers, info.numbers, 'saved numbers are current: run npm run cad');
  });

  test(`${b.id}: print files are closed solids that match the CAD`, () => {
    for (const p of parts.filter((q) => q.printed)) {
      const file = read(`hardware/${b.id}/print/${p.id}.stl`);
      assert.ok(isClosed(file), p.id + ': closed surface');
      const a = summarise(file), c = summarise(toSTL(toPrint(p.solid.decompose()[0], b.rot[p.id] || [0, 0, 0])));
      assert.ok(Math.abs(a.vol - c.vol) < 1e-3 * c.vol, p.id + ': stale, run npm run cad');
      assert.ok(Math.abs(a.box[2]) < 0.01, p.id + ': lowest face on the bed');
    }
  });

  test(`${b.id}: the saved servo table matches the linkage`, () => {
    info.table.grid.forEach((ax, i) => info.table.grid.forEach((ay, j) => b.servoDeg(ax, ay).forEach((v, k) => assert.ok(Math.abs(v - info.table.servo[i][j][k]) < 0.01))));
  });
}

test('the checks catch the faults they exist for', () => {
  const b = BUILDS[0], parts = b.parts();
  const without = parts.filter((p) => p.id !== 'rods');
  assert.ok(b.check(without).failures.some((f) => f.startsWith('floating part')), 'a missing rod leaves the plates floating');
  const long = parts.map((p) => (p.sweep ? { ...p, sweep: p.sweep.scale([2, 2, 1]) } : p));
  assert.ok(b.check(long).failures.some((f) => f.startsWith('propeller clearance')), 'an oversize propeller is caught');
  const heavy = parts.map((p) => (p.id === 'battery' ? { ...p, g: 900 } : p));
  assert.ok(b.check(heavy).failures.some((f) => f.startsWith('thrust to weight')), 'too much mass is caught');
});
