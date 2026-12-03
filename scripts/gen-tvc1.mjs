// Writes every TVC-1 manufacturing file from scripts/cad/tvc1.mjs.
//   node scripts/gen-tvc1.mjs   ->  hardware/tvc1/{print/*.stl, laser/*.dxf|svg, view/*.stl, parts.json, tvc1-files.zip}
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSTL, toPrint, stats, union } from './cad/lib.mjs';
const V = process.argv[2] === 'tvc3' ? 'tvc3' : 'tvc1';
const T = await import(`./cad/${V}.mjs`);

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'hardware', V);
for (const d of ['print', 'laser', 'view']) mkdirSync(join(out, d), { recursive: true });
const files = [];
const save = (rel, data) => { writeFileSync(join(out, rel), data); if (!rel.startsWith('view')) files.push({ name: rel, data: Buffer.from(data) }); };

// ---------------- printed parts
const printed = T.PRINTED.map((p) => {
  const m = toPrint(p.build(), p.rot), s = stats(m);
  save(`print/${p.id}.stl`, toSTL(m, p.id));
  return { id: p.id, qty: p.qty, material: p.mat, settings: p.infill, size_mm: s.size, solid_g: Math.round((s.volume_mm3 / 1000) * 1.27) };
});

// ---------------- laser parts: DXF (R12 lines and circles) and SVG (mm), cut lines only
const loopsOf = (p) => (p.cs ? p.cs.toPolygons() : [p.outline, ...p.slots]);
const dxf = (p) => {
  const e = [];
  const line = (a, b) => e.push('0', 'LINE', '8', 'CUT', '10', a[0].toFixed(3), '20', a[1].toFixed(3), '11', b[0].toFixed(3), '21', b[1].toFixed(3));
  for (const loop of loopsOf(p)) loop.forEach((v, i) => line(v, loop[(i + 1) % loop.length]));
  for (const [x, y, r] of p.holes || []) e.push('0', 'CIRCLE', '8', 'CUT', '10', x.toFixed(3), '20', y.toFixed(3), '40', r.toFixed(3));
  return ['0', 'SECTION', '2', 'ENTITIES', ...e, '0', 'ENDSEC', '0', 'EOF', ''].join('\n');
};
const svg = (p) => {
  const all = loopsOf(p).flat(), xs = all.map((v) => v[0]), ys = all.map((v) => v[1]);
  const x0 = Math.min(...xs) - 2, y1 = Math.max(...ys) + 2, w = Math.max(...xs) - x0 + 2, h = y1 - Math.min(...ys) + 2;
  const path = loopsOf(p).map((l) => 'M' + l.map(([x, y]) => `${(x - x0).toFixed(3)},${(y1 - y).toFixed(3)}`).join('L') + 'Z').join('');
  const holes = (p.holes || []).map(([x, y, r]) => `<circle cx="${(x - x0).toFixed(3)}" cy="${(y1 - y).toFixed(3)}" r="${r}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(2)}mm" height="${h.toFixed(2)}mm" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}" fill="none" stroke="#ff0000" stroke-width="0.1"><path d="${path}"/>${holes}</svg>\n`;
};
const laser = T.LASER().map((p) => {
  save(`laser/${p.id}.dxf`, dxf(p));
  save(`laser/${p.id}.svg`, svg(p));
  const all = loopsOf(p).flat(), xs = all.map((v) => v[0]), ys = all.map((v) => v[1]);
  return { id: p.id, qty: p.qty, thickness_mm: p.t ?? T.D.sheet, size_mm: [+(Math.max(...xs) - Math.min(...xs)).toFixed(1), +(Math.max(...ys) - Math.min(...ys)).toFixed(1)], mass_g: Math.round((T.flatSolid(p).volume() / 1000) * (V === 'tvc3' ? 0.68 : 1.19)) };
});

// ---------------- meshes for the web view: what stays still, what swings with the ring, what swings with the cup
const a = T.assembly(0, 0, 1);
const noProp = (o) => Object.entries(o).filter(([k]) => !k.startsWith('prop')).map(([, m]) => m);
const pick = (test) => union(Object.entries(a.fixed).filter(([k]) => test(k)).map(([, m]) => m));
if (V === 'tvc3') {                                            // separate colours in the viewer
  save('view/fixed.stl', toSTL(pick((k) => !/^(fin|skin|nose)/.test(k)), 'fixed'));
  save('view/fins.stl', toSTL(pick((k) => k.startsWith('fin')), 'fins'));
  save('view/skin.stl', toSTL(pick((k) => k === 'skin'), 'skin'));
  save('view/nose.stl', toSTL(pick((k) => k === 'nose'), 'nose'));
} else save('view/fixed.stl', toSTL(union(Object.values(a.fixed)), 'fixed'));
save('view/ring.stl', toSTL(union(Object.values(a.ring)), 'ring'));
save('view/cup.stl', toSTL(union(noProp(a.cup)), 'cup'));
save('view/prop.stl', toSTL(union(Object.entries(a.cup).filter(([k]) => k.startsWith('prop')).map(([, m]) => m)), 'prop'));

const info = {
  generated_by: 'scripts/gen-tvc1.mjs', units: 'mm', sheet_mm: T.D.sheet ?? [T.D.finT, T.D.deckT], pivot_z: T.D.pivotZ, gimbal_limit_deg: T.D.gimbalLimitDeg,
  rod: T.D.rod ? { diameter: T.D.rod, length: T.ROD_LENGTH, qty: 4 } : null, printed, laser,
};
save('parts.json', JSON.stringify(info, null, 2) + '\n');

// ---------------- one zip with everything needed to build (stored, fixed date)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const locals = [], central = [];
let offset = 0;
for (const { name, data } of files) {
  const n = Buffer.from(name), crc = crc32(data), date = (46 << 9) | (1 << 5) | 1;
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(date, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(date, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
  locals.push(lh, n, data); central.push(ch, n); offset += 30 + n.length + data.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
writeFileSync(join(out, `${V}-files.zip`), Buffer.concat([...locals, cd, end]));
console.log(`${V}: ${printed.length} printed designs, ${laser.length} laser designs, `);
console.log(laser.map((l) => `${l.id} ${l.size_mm.join('x')} ${l.mass_g} g x${l.qty}`).join('\n'));
