// Line drawings for every model into assets/art/: <id>.svg and, where useful, <id>-x.svg (exploded).
import { mkdirSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lineArt, solidTris, isAccent } from './art.mjs';
import * as V1 from './cad/v1.mjs';
import * as V2 from './cad/v2.mjs';
import { INFO, horn, bar, tip } from './cad/mech.mjs';
import { vehicle } from './cad/vehicle.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'art');
mkdirSync(out, { recursive: true });
const write = (name, meshes, title, opts) => { writeFileSync(join(out, name + '.svg'), lineArt(meshes, { title, ...opts })); console.log('art', name); };

const fromParts = (parts, explode = 0) => parts.map((p) => ({ accent: isAccent(p.id), tris: solidTris((explode ? p.solid.translate((p.explode || [0, 0, 0]).map((v) => v * explode)) : p.solid).simplify(0.6)) }));
const linkage = (m) => (m.links || []).flatMap((L) => [{ accent: true, tris: solidTris(horn(L, 0)) }, { accent: false, tris: solidTris(bar(tip(L, 0), L.ear, 0.9)) }]);

for (const [id, V] of [['v1', V1], ['v2', V2]]) {
  write(id, fromParts(V.PARTS()), id.toUpperCase());
  write(id + '-x', fromParts(V.PARTS(), 1.1), id.toUpperCase() + ' exploded');
}
for (const [key, n] of [['v3', 1], ['v4', 2], ['v5', 3], ['v6', 4], ['v7', 5]]) {
  const g = INFO[key].build(), v = vehicle(key);
  const only = g.parts.filter((p) => p.id !== 'prop');
  write('g' + n, [...fromParts(only), ...linkage(g)], INFO[key].name);
  write('g' + n + '-x', fromParts(only, 1.2), INFO[key].name + ' exploded');
  write(key, [...fromParts(v.parts), ...linkage(v)], key.toUpperCase());
  write(key + '-x', fromParts(v.parts, 1), key.toUpperCase() + ' exploded');
}

// RK-1 is a three.js model (y up): resolve "three" to the vendored copy and rotate to z up.
const three = pathToFileURL(join(root, 'vendor', 'three', 'three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: ${JSON.stringify(three)}, shortCircuit: true }; if (s.startsWith('three/addons/')) return { url: new URL('addons/' + s.slice(13), ${JSON.stringify(three)}).href, shortCircuit: true }; return n(s, c); }`));
const { buildRocket } = await import('../src/models/rocket.js');
const { THREE } = await import('../src/common/kit.js');
for (const [name, explode] of [['rk1', 0], ['rk1-x', 0.75]]) {
  const m = buildRocket();
  m.setGimbal(4, -3);
  if (explode) m.parts.setExplode(explode);
  m.root.updateMatrixWorld(true);
  const meshes = [], v = new THREE.Vector3();
  for (const p of m.parts.list()) {
    if (p.id === 'test-stand') continue;
    p.group.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, a = g.attributes.position, tris = new Float64Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); tris[i * 3] = v.x; tris[i * 3 + 1] = -v.z; tris[i * 3 + 2] = v.y; }
      meshes.push({ tris, accent: p.category === 'actuation' || p.category === 'propulsion' });
    });
  }
  write(name, meshes, 'RK-1' + (explode ? ' exploded' : ''), { eyeDir: [1, -1.2, 0.72] });
}
