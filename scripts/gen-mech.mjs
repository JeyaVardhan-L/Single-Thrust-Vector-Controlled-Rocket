// V3 to V7 from scripts/cad/mech.mjs: print files, viewer meshes, line drawings, zip, parts.json, guide and servo table.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSTL, toPrint, stats } from './cad/lib.mjs';
import * as M from './cad/mech.mjs';
import { TEXT, guide } from './cad/mech-text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const GRID = [-8, -4, 0, 4, 8];
const ROT = { 'sector-outer': [-90, 0, 0], 'sector-inner': [0, 90, 0], 'pinion-a': [90, 0, 0], 'pinion-b': [0, 90, 0] };

const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const eye = norm([1, -1.35, 0.75]), right = norm(cross([0, 0, 1], eye)), up = cross(eye, right);
const tint = (c) => '#' + [16, 8, 0].map((s) => Math.round(255 - (255 - ((c >> s) & 255)) * 0.42).toString(16).padStart(2, '0')).join('');
function drawing(parts, explode) {
  const tris = [], labels = [];
  parts.forEach((p, n) => {
    const off = p.explode.map((v) => v * explode);
    const pieces = [p.solid.translate(off)];
    let anchor = null;
    for (const piece of pieces) {
      const mesh = piece.simplify(0.5).refineToLength(90).getMesh(), vp = mesh.vertProperties, np = mesh.numProp, tv = mesh.triVerts;
      const local = [], edges = new Map();
      for (let t = 0; t < tv.length; t += 3) {
        const v = [0, 1, 2].map((k) => { const i = tv[t + k] * np; return [vp[i], vp[i + 1], vp[i + 2]]; });
        const normal = norm(cross(v[1].map((x, i) => x - v[0][i]), v[2].map((x, i) => x - v[0][i])));
        const tri = { v, normal, fill: tint(p.color), edges: [] };
        local.push(tri);
        for (let k = 0; k < 3; k++) {
          const key = [v[k], v[(k + 1) % 3]].map((q) => q.map((x) => x.toFixed(2)).join()).sort().join('|');
          if (!edges.has(key)) edges.set(key, []);
          edges.get(key).push([tri, k]);
        }
      }
      for (const list of edges.values()) if (list.length === 2 && dot(list[0][0].normal, list[1][0].normal) < 0.85) for (const [tri, k] of list) tri.edges.push(k);
      for (const tri of local) {
        if (dot(tri.normal, eye) <= 0) continue;                         // back faces
        const s = tri.v.map((q) => [dot(q, right) * 5, -dot(q, up) * 5]);
        tris.push({ ...tri, s, depth: tri.v.reduce((a, q) => a + dot(q, eye), 0) / 3 });
        for (const q of s) if (!anchor || q[0] > anchor[0]) anchor = q;
      }
    }
    labels.push({ n: n + 1, name: p.name, anchor, color: '#' + p.color.toString(16).padStart(6, '0') });
  });
  tris.sort((a, b) => a.depth - b.depth);
  const xs = tris.flatMap((t) => t.s.map((q) => q[0])), ys = tris.flatMap((t) => t.s.map((q) => q[1]));
  const pad = 40, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
  const f = (q) => `${(q[0] - x0).toFixed(0)},${(q[1] - y0).toFixed(0)}`;
  let body = '';
  // merge runs of the same colour that have no edge lines: the same picture in a much smaller file
  let run = '', fill = null;
  const flush = () => { if (run) body += '<path d="' + run + '" fill="' + fill + '" stroke="' + fill + '" stroke-width=".8"/>'; run = ''; };
  for (const t of tris) {
    const [a, b, c] = t.s;
    const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    if (area < 0.15 && !t.edges.length) continue;
    if (t.fill !== fill) { flush(); fill = t.fill; }
    run += 'M' + t.s.map(f).join(' ') + 'Z';
    if (t.edges.length) { flush(); body += '<path d="' + t.edges.map((k) => 'M' + f(t.s[k]) + ' ' + f(t.s[(k + 1) % 3])).join('') + '" stroke="#1a1a22" stroke-width="1.3" fill="none"/>'; }
  }
  flush();
  let legend = '', extra = 0;
  if (explode) {
    extra = 640;
    const sorted = [...labels].sort((a, b) => a.anchor[1] - b.anchor[1]);
    sorted.forEach((l, i) => {
      const ty = 30 + (i * (h - 60)) / (sorted.length - 1);
      legend += `<path d="M${f(l.anchor)}L${(w + 10).toFixed(0)},${ty.toFixed(0)}" stroke="#8a8a92" stroke-width=".6" stroke-dasharray="3 3" fill="none"/>` +
        `<rect x="${(w + 12).toFixed(0)}" y="${(ty - 11).toFixed(0)}" width="22" height="22" fill="${l.color}"/><text x="${(w + 44).toFixed(0)}" y="${(ty + 8).toFixed(0)}">${String(i + 1).padStart(2, '0')}  ${l.name.replace(/&/g, '&amp;')}</text>`;
    });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(w + extra).toFixed(0)} ${h.toFixed(0)}" stroke-linecap="round" stroke-linejoin="round" font-family="ui-monospace,Menlo,monospace" font-size="22" fill="#111113"><rect width="100%" height="100%" fill="#ffffff"/>${body}${legend}</svg>\n`;
}

const tables = {};
for (const id of Object.keys(M.INFO)) {
  const model = M.INFO[id].build(), out = join(root, 'hardware', id);
  for (const d of ['print', 'view', 'drawings']) mkdirSync(join(out, d), { recursive: true });
  mkdirSync(join(root, 'docs', id), { recursive: true });
  const zipped = [];
  const save = (rel, data, pack = false) => { writeFileSync(join(out, rel), data); if (pack) zipped.push({ name: rel, data: Buffer.from(data) }); };

  const printed = model.parts.filter((p) => p.printed).map((p) => {
    const m = toPrint(p.solid, ROT[p.id] || [0, 0, 0]);
    save(`print/${p.id}.stl`, toSTL(m, p.id), true);
    return { id: p.id, name: p.name, size_mm: stats(m).size };
  });
  for (const p of model.parts) save(`view/${p.id}.stl`, toSTL(p.solid, p.id));

  // horns and rods at the centre position, for the drawings
  const links = model.links || [];
  const moving = links.flatMap((L, i) => [
    { id: 'horn' + i, name: 'Servo horn ' + 'AB'[i], color: 0x222222, explode: model.parts.find((p) => p.id === 'servo-' + 'ab'[i]).explode, solid: M.horn(L, 0) },
    { id: 'rod' + i, name: `Pushrod ${'AB'[i]}, ${L.rod.toFixed(0)} mm`, color: 0x495057, explode: model.parts.find((p) => p.id === 'servo-' + 'ab'[i]).explode.map((v) => v * 0.6), solid: M.bar(M.tip(L, 0), L.ear, 0.8) },
  ]);
  const all = [...model.parts, ...moving];
  save('drawings/assembled.svg', drawing(all, 0));
  save('drawings/exploded.svg', drawing(all, 1.3));

  const table = GRID.map((ax) => GRID.map((ay) => M.servoDegrees(model, ax, ay).map((v) => +v.toFixed(2))));
  tables[id] = table;
  const travel = [0, 1].map((i) => +Math.max(...table.flat().map((v) => Math.abs(v[i]))).toFixed(1));
  const info = {
    generated_by: 'scripts/gen-mech.mjs', units: 'mm', id, name: M.INFO[id].name, text: M.INFO[id].text, gimbal_limit_deg: M.LIMIT, servo_travel_deg: travel,
    parts: model.parts.map(({ id: pid, name, color, group, explode, desc, printed: pr }) => ({ id: pid, name, color, group, explode, desc, printed: pr })),
    printed, spins: model.spins || [], links, table: { grid: GRID, servo: table }, steps: TEXT[id].steps,
  };
  save('parts.json', JSON.stringify(info, null, 1) + '\n', true);
  writeFileSync(join(root, 'docs', id, 'README.md'), guide(id, info));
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
  console.log(id, 'written:', printed.length, 'printed parts, servo travel', travel.join('/'));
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
