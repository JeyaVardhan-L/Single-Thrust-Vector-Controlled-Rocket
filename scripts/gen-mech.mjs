// Gimbal mechanisms g1..g5 and the complete builds v3..v7: print files, viewer meshes, drawings, zips, guides, servo table.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSTL, toPrint, stats } from './cad/lib.mjs';
import * as M from './cad/mech.mjs';
import { vehicle, mass } from './cad/vehicle.mjs';
import { lineArt, solidTris, isAccent } from './art.mjs';
import { TEXT, gimbalSteps, vehicleSteps, gimbalGuide, vehicleGuide } from './cad/mech-text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GRID = [-8, -4, 0, 4, 8];
const ROT = { 'sector-outer': [-90, 0, 0], 'sector-inner': [0, 90, 0], 'pinion-a': [90, 0, 0], 'pinion-b': [0, 90, 0] };
const STYLE = '<style>.l{stroke:#111113;stroke-width:1}.a{stroke:#2b4cf2;stroke-width:1}.f{fill:#2b4cf2;fill-opacity:.28}</style><rect width="100%" height="100%" fill="#fff"/>';

function build(id, key, model, isVehicle, tables) {
  const dir = isVehicle ? id : `gimbals/${id}`, out = join(root, 'hardware', dir), doc = join(root, 'docs', dir);
  rmSync(out, { recursive: true, force: true });
  for (const d of ['print', 'view', 'drawings']) mkdirSync(join(out, d), { recursive: true });
  mkdirSync(doc, { recursive: true });
  const zipped = [];
  const save = (rel, data, pack = false) => { writeFileSync(join(out, rel), data); if (pack) zipped.push({ name: rel, data: Buffer.from(data) }); };

  const printed = model.parts.filter((p) => p.printed).map((p) => {
    const pieces = p.solid.decompose(), m = toPrint(pieces[0], ROT[p.id] || [0, 0, 0]);
    save(`print/${p.id}.stl`, toSTL(m, p.id), true);
    return { id: p.id, name: p.name, qty: pieces.length, size_mm: stats(m).size };
  });
  for (const p of model.parts) save(`view/${p.id}.stl`, toSTL(p.solid, p.id));

  const links = model.links || [];
  const moving = links.flatMap((L) => [{ id: 'horn', solid: M.horn(L, 0), explode: [0, 0, 0] }, { id: 'pushrod', solid: M.bar(M.tip(L, 0), L.ear, 0.9), explode: [0, 0, 0] }]);
  const art = (e) => lineArt([...model.parts, ...(e ? [] : moving)].map((p) => ({ accent: isAccent(p.id), tris: solidTris((e ? p.solid.translate(p.explode.map((v) => v * e)) : p.solid).simplify(0.6)) })), { title: id }).replace('fill="none" stroke-linecap="round">', 'fill="none" stroke-linecap="round">' + STYLE);
  save('drawings/assembled.svg', art(0));
  save('drawings/exploded.svg', art(isVehicle ? 1 : 1.2));

  const table = GRID.map((ax) => GRID.map((ay) => M.servoDegrees(model, ax, ay).map((v) => +v.toFixed(2))));
  if (tables) tables[key] = table;
  const travel = [0, 1].map((i) => +Math.max(...table.flat().map((v) => Math.abs(v[i]))).toFixed(1));
  const info = {
    generated_by: 'scripts/gen-mech.mjs', units: 'mm', id, mechanism: TEXT[key].gimbal, name: M.INFO[key].name, text: M.INFO[key].text, gimbal_limit_deg: M.LIMIT, servo_travel_deg: travel,
    ...(isVehicle ? { mass_g: mass(model) } : {}),
    parts: model.parts.map(({ id: pid, name, color, group, explode, desc, printed: pr }) => ({ id: pid, name, color, group, explode, desc, printed: pr })),
    printed, spins: model.spins || [], links, table: { grid: GRID, servo: table }, steps: isVehicle ? vehicleSteps(key) : gimbalSteps(key),
  };
  save('parts.json', JSON.stringify(info, null, 1) + '\n', true);
  writeFileSync(join(doc, 'README.md'), (isVehicle ? vehicleGuide : gimbalGuide)(key, info));
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const locals = [], central = [];
let offset = 0;
for (const { name, data } of zipped) {
  const n = Buffer.from(name), crc = crc32(data), date = (46 << 9) | (1 << 5) | 1;
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(date, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(date, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
  locals.push(lh, n, data); central.push(ch, n); offset += 30 + n.length + data.length;
}
const cd = Buffer.concat(central), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(zipped.length, 8); end.writeUInt16LE(zipped.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  writeFileSync(join(out, `${id}-files.zip`), Buffer.concat([...locals, cd, end]));
  console.log(id, 'written:', printed.length, 'printed parts, servo travel', travel.join('/'), isVehicle ? info.mass_g + ' g' : '');
}

const tables = {};
for (const key of Object.keys(M.INFO)) {
  build(TEXT[key].gimbal, key, M.INFO[key].build(), false, tables);
  build(key, key, vehicle(key), true);
}

const n = (v) => v.toFixed(2) + 'f';
writeFileSync(join(root, 'firmware', 'mech', 'include', 'mech_table.h'), `// Generated by scripts/gen-mech.mjs from the CAD geometry. Servo angle (degrees) for a gimbal tilt about X and Y.
#pragma once
#ifndef MECH
#define MECH 3
#endif

constexpr float MECH_STEP = 4.f;   // table spacing: -8, -4, 0, 4, 8 degrees
${Object.entries(tables).map(([id, t], i) => `${i ? '#elif' : '#if'} MECH == ${id.slice(1)}\nconstexpr float MECH_TABLE[5][5][2] = {   // [tilt about X][tilt about Y][servo A, servo B]\n${t.map((row) => '  {' + row.map((v) => `{${n(v[0])}, ${n(v[1])}}`).join(', ') + '},').join('\n')}\n};`).join('\n')}
#else
#error "MECH must be 3 to 7"
#endif

/** Bilinear interpolation; tilts are clamped to +-8 degrees. */
inline void mechServo(float ax, float ay, float out[2]) {
  auto cell = [](float v, float& f) { float u = (v < -8.f ? -8.f : v > 8.f ? 8.f : v) / MECH_STEP + 2.f; int i = (int)u; if (i > 3) i = 3; f = u - i; return i; };
  float fx, fy;
  const int i = cell(ax, fx), j = cell(ay, fy);
  for (int k = 0; k < 2; ++k)
    out[k] = (1 - fx) * ((1 - fy) * MECH_TABLE[i][j][k] + fy * MECH_TABLE[i][j + 1][k]) + fx * ((1 - fy) * MECH_TABLE[i + 1][j][k] + fy * MECH_TABLE[i + 1][j + 1][k]);
}
`);
