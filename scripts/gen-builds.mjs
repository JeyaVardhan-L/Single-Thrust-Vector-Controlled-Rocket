// Every build from its CAD: print files, viewer meshes, drawings, data, zip and build guide.
//   node scripts/gen-builds.mjs            write hardware/<id>/ and docs/<id>/
//   node scripts/gen-builds.mjs --check    fail if a saved file differs from the CAD
import { mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSTL, toPrint, stats, summarise } from './cad/lib.mjs';
import { assemblyMass } from './cad/solids.mjs';
import { BUILDS } from './cad/builds.mjs';
import { lineArt, solidTris, isAccent } from './art.mjs';
import { zip } from './zip.mjs';
import { bar } from './cad/solids.mjs';
import { guide } from './cad/guide.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const onlyCheck = process.argv.includes('--check');
const GRID = [-1, -0.5, 0, 0.5, 1];
const STYLE = '<style>.l{stroke:#111113;stroke-width:1}.a{stroke:#2b4cf2;stroke-width:1}.f{fill:#2b4cf2;fill-opacity:.28}</style><rect width="100%" height="100%" fill="#fff"/>';
let stale = 0;

for (const b of BUILDS) {
  const parts = b.parts();
  const out = join(root, 'hardware', b.id), doc = join(root, 'docs', b.id);
  const printed = parts.filter((p) => p.printed);
  const stl = (p) => toSTL(toPrint(p.solid.decompose()[0], b.rot[p.id] || [0, 0, 0]), p.id);

  if (onlyCheck) {
    for (const p of printed) {
      const path = join(out, 'print', `${p.id}.stl`);
      const a = existsSync(path) ? summarise(readFileSync(path)) : null, c = summarise(stl(p));
      if (!a || Math.abs(a.vol - c.vol) > 1e-3 * c.vol || a.box.some((v, i) => Math.abs(v - c.box[i]) > 0.05)) { stale++; console.error('stale:', b.id, p.id); }
    }
    continue;
  }

  rmSync(out, { recursive: true, force: true });
  for (const d of ['print', 'view', 'drawings']) mkdirSync(join(out, d), { recursive: true });
  mkdirSync(doc, { recursive: true });
  const packed = [];
  const printList = printed.map((p) => {
    const data = stl(p), qty = p.qty || 1;
    writeFileSync(join(out, 'print', `${p.id}.stl`), data);
    packed.push({ name: `${p.id}.stl`, data });
    return { id: p.id, name: p.name, qty, size_mm: stats(toPrint(p.solid.decompose()[0], b.rot[p.id] || [0, 0, 0])).size, g: +(p.g / qty).toFixed(1) };
  });
  for (const p of parts) writeFileSync(join(out, 'view', `${p.id}.stl`), toSTL(p.solid.simplify(0.05), p.id));

  const moving = b.links.flatMap((L) => { const s = L.at.map((v, i) => v + L.dir[i] * L.r); return [{ id: 'horn', solid: bar(L.at, s, 2), explode: [0, 0, 0] }, { id: 'pushrod', solid: bar(s, L.ear, 1.1), explode: [0, 0, 0] }]; });
  const art = (k) => lineArt([...parts, ...(k ? [] : moving)].map((p) => ({ accent: isAccent(p.id), tris: solidTris((k ? p.solid.translate(p.explode.map((v) => v * k)) : p.solid).simplify(0.8)) })), { title: b.name })
    .replace('fill="none" stroke-linecap="round">', 'fill="none" stroke-linecap="round">' + STYLE);
  writeFileSync(join(out, 'drawings', 'assembled.svg'), art(0));
  writeFileSync(join(out, 'drawings', 'exploded.svg'), art(0.9));
  mkdirSync(join(root, 'assets', 'art'), { recursive: true });
  writeFileSync(join(root, 'assets', 'art', `${b.id}.svg`), art(0).replace(STYLE, ''));
  writeFileSync(join(root, 'assets', 'art', `${b.id}-x.svg`), art(0.9).replace(STYLE, ''));

  const { numbers, failures } = b.check(parts);
  if (failures.length) { console.error(b.id, 'fails its design checks:\n  ' + failures.join('\n  ')); process.exit(1); }
  const m = assemblyMass(parts);
  const table = GRID.map((i) => GRID.map((j) => b.servoDeg(i * b.limit, j * b.limit).map((v) => +v.toFixed(2))));
  const info = {
    generated_by: 'scripts/gen-builds.mjs', units: 'mm, g', id: b.id, name: b.name, tagline: b.tagline, text: b.text,
    gimbal_limit_deg: b.limit, numbers, mass_g: Math.round(m.g),
    parts: parts.map(({ id, name, color, mat, group, explode, desc, printed: pr, g, from, spin }) => ({ id, name, color, mat, group, explode, desc, printed: pr, g, from, ...(spin ? { spin } : {}) })),
    printed: printList, buy: b.buy, measure: b.measure, links: b.links, steps: b.steps,
    table: { grid: GRID.map((i) => i * b.limit), servo: table },
  };
  const json = JSON.stringify(info, null, 1) + '\n';
  writeFileSync(join(out, 'parts.json'), json);
  packed.push({ name: 'parts.json', data: Buffer.from(json) });
  writeFileSync(join(out, `${b.id}-files.zip`), zip(packed));
  writeFileSync(join(doc, 'README.md'), guide(b, info));
  console.log(b.id, 'written:', printList.length, 'printed parts,', info.mass_g, 'g, checks pass');
}
if (onlyCheck) { if (stale) { console.error(`${stale} stale file(s); run npm run cad`); process.exit(1); } console.log('print files match the CAD'); }
