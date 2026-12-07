// Isometric line drawings with hidden lines removed. One renderer for every model so they all look the same.
// Output is a small transparent SVG; the page colours it with the theme: .l ink lines, .a accent lines, .f accent fill.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** meshes: [{ tris: flat array of x,y,z per vertex (z up), accent }] */
export function lineArt(meshes, { eyeDir = [1, -1.25, 0.72], size = 1000, title = '' } = {}) {
  const eye = norm(eyeDir), right = norm(cross([0, 0, 1], eye)), up = cross(eye, right);
  const proj = (p) => [dot(p, right), -dot(p, up), dot(p, eye)];
  const all = meshes.map((m) => {
    const v = [];
    for (let i = 0; i < m.tris.length; i += 3) v.push(proj([m.tris[i], m.tris[i + 1], m.tris[i + 2]]));
    return { ...m, v };
  });
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of all) for (const p of m.v) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const pad = 12, k = (size - 2 * pad) / Math.max(x1 - x0, y1 - y0);
  const W = Math.ceil((x1 - x0) * k + 2 * pad), H = Math.ceil((y1 - y0) * k + 2 * pad);
  for (const m of all) m.v = m.v.map((p) => [(p[0] - x0) * k + pad, (p[1] - y0) * k + pad, p[2]]);

  // depth buffer: larger = nearer to the eye
  const z = new Float32Array(W * H).fill(-1e9), acc = new Uint8Array(W * H);
  for (const m of all) for (let t = 0; t < m.v.length; t += 3) {
    const [a, b, c] = [m.v[t], m.v[t + 1], m.v[t + 2]];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-6) continue;
    const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
      const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const d = w0 * a[2] + w1 * b[2] + w2 * c[2], i = y * W + x;
      if (d > z[i]) { z[i] = d; acc[i] = m.accent ? 1 : 0; }
    }
  }
  const visible = (x, y, d) => {
    const cx = Math.round(x - 0.5), cy = Math.round(y - 0.5);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= W || Y >= H || z[Y * W + X] <= d + 1.2) return true;
    }
    return false;
  };

  const paths = { l: [], a: [] };
  const n = (v) => Math.round(v);
  const seen = new Set();
  for (const m of all) {
    // feature edges: outlines, and creases sharper than about 30 degrees
    const edges = new Map();
    for (let t = 0; t < m.v.length; t += 3) {
      const i = t * 3, p = [0, 1, 2].map((j) => [m.tris[i + j * 3], m.tris[i + j * 3 + 1], m.tris[i + j * 3 + 2]]);
      const nr = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      for (let j = 0; j < 3; j++) {
        const key = [p[j], p[(j + 1) % 3]].map((q) => q.map((v) => v.toFixed(2)).join()).sort().join('|');
        const e = edges.get(key) || { a: m.v[t + j], b: m.v[t + ((j + 1) % 3)], n: [] };
        e.n.push(nr); edges.set(key, e);
      }
    }
    for (const e of edges.values()) {
      const [p, q] = e.n;
      const front = e.n.map((v) => dot(v, eye) > 0);
      const feature = e.n.length !== 2 || front[0] !== front[1] || (front[0] && dot(p, q) < 0.86);
      if (!feature) continue;
      const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), steps = Math.max(1, Math.ceil(len / 2.5));
      const pt = (s) => [0, 1, 2].map((c) => e.a[c] + ((e.b[c] - e.a[c]) * s) / steps);
      let start = null;
      for (let s = 0; s <= steps; s++) {
        const mid = s < steps ? pt(s + 0.5) : null;
        const on = mid && visible(mid[0], mid[1], mid[2]);
        if (on && start === null) start = s;
        if (!on && start !== null) { const A = pt(start), B = pt(s), d = `M${n(A[0])} ${n(A[1])}L${n(B[0])} ${n(B[1])}`; start = null; if (!seen.has(d) && (n(A[0]) !== n(B[0]) || n(A[1]) !== n(B[1]))) { seen.add(d); paths[m.accent ? 'a' : 'l'].push(d); } }
      }
    }
  }
  // accent fill as horizontal runs of visible accent pixels
  const row = 2, runs = [];
  for (let y = 0; y < H; y += row) {
    let s = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && acc[Math.min(H - 1, y + 1) * W + x];
      if (on && s < 0) s = x;
      if (!on && s >= 0) { runs.push(`M${s} ${y}h${x - s}v${row}h${s - x}z`); s = -1; }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="art" role="img" aria-label="${title}" fill="none" stroke-linecap="round">`
    + `<path class="f" d="${runs.join('')}"/><path class="l" d="${paths.l.join('')}"/><path class="a" d="${paths.a.join('')}"/></svg>\n`;
}

/** Triangles of a manifold solid as a flat array. */
export function solidTris(solid) {
  const mesh = solid.getMesh(), vp = mesh.vertProperties, np = mesh.numProp, tv = mesh.triVerts, out = new Float64Array(tv.length * 3);
  for (let i = 0; i < tv.length; i++) { const o = tv[i] * np; out[i * 3] = vp[o]; out[i * 3 + 1] = vp[o + 1]; out[i * 3 + 2] = vp[o + 2]; }
  return out;
}
/** Parts that are drawn in the accent colour: what moves the rocket. */
export const isAccent = (id) => /servo|motor|prop|pinion|sector|horn|gear|actuat/i.test(id);
