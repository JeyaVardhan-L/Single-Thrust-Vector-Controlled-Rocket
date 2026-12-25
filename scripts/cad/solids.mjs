// Shared helpers for the three vehicles: struts, propellers and mass properties from the solids themselves.
import { Manifold, CrossSection, cylA, union } from './lib.mjs';

const D2R = Math.PI / 180;
const sub = (a, b) => a.map((v, i) => v - b[i]);

/** Round bar (tube of outer radius r, optionally hollow with inner radius ri) between two points. */
export function bar(a, b, r, ri = 0, seg = 24) {
  const d = sub(b, a), l = Math.hypot(...d);
  const tilt = Math.acos(d[2] / l) / D2R, az = Math.atan2(d[1], d[0]) / D2R;
  let m = Manifold.cylinder(l, r, r, seg, false);
  if (ri) m = m.subtract(Manifold.cylinder(l + 2, ri, ri, seg, false).translate([0, 0, -1]));
  return m.rotate([0, tilt, az]).translate(a);
}

/** Point at radius r and azimuth a (degrees), height z. */
export const at = (r, a, z) => [r * Math.cos(a * D2R), r * Math.sin(a * D2R), z];

/** Two-blade propeller of diameter d (mm), hub mid-height z, turning sense s (+1 or -1). For display. */
export function blades(d, z, s, chord = d * 0.085) {
  const R = d / 2;
  const plan = CrossSection.ofPolygons([[[6, -chord * 0.3], [R * 0.32, -chord * 0.62], [R * 0.7, -chord * 0.48], [R * 0.98, -chord * 0.2], [R, 0],
    [R * 0.98, chord * 0.15], [R * 0.6, chord * 0.42], [R * 0.3, chord * 0.5], [6, chord * 0.3]]]);
  const one = Manifold.extrude(plan, 1.6, 0, 0, [1, 1], true).rotate([s * 11, 0, 0]);
  return union([one, one.rotate([0, 0, 180]), cylA('z', 7, -4, 4)]).translate([0, 0, z]);
}

/**
 * Volume, centre and inertia tensor (about the centre) of a closed mesh of uniform density, from signed tetrahedra.
 * Units: mm3, mm, mm5.
 */
export function massProps(solid) {
  const mesh = solid.getMesh(), v = mesh.vertProperties, n = mesh.numProp, t = mesh.triVerts;
  let V = 0;
  const first = [0, 0, 0], C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const j = t[i + k] * n; return [v[j], v[j + 1], v[j + 2]]; });
    const det = a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
    V += det / 6;
    for (let p = 0; p < 3; p++) {
      first[p] += (det / 24) * (a[p] + b[p] + c[p]);
      for (let q = 0; q < 3; q++) {
        C[p][q] += (det / 120) * (2 * a[p] * a[q] + 2 * b[p] * b[q] + 2 * c[p] * c[q]
          + a[p] * b[q] + a[q] * b[p] + a[p] * c[q] + a[q] * c[p] + b[p] * c[q] + b[q] * c[p]);
      }
    }
  }
  const com = first.map((f) => f / V);
  const S = C.map((row, p) => row.map((x, q) => x - V * com[p] * com[q]));
  const tr = S[0][0] + S[1][1] + S[2][2];
  return { volume: V, com, inertia: S.map((row, p) => row.map((x, q) => (p === q ? tr - x : -x))) };
}

/** Total mass (g), centre of mass (mm) and inertia about it (kg m2) of parts that carry a mass `g`. */
export function assemblyMass(parts) {
  const items = parts.filter((p) => p.g > 0).map((p) => {
    const m = massProps(p.solid);
    return { g: p.g, com: m.com, I: m.inertia.map((r) => r.map((x) => (x / m.volume) * p.g * 1e-9)) };
  });
  const g = items.reduce((s, i) => s + i.g, 0);
  const com = [0, 1, 2].map((k) => items.reduce((s, i) => s + i.g * i.com[k], 0) / g);
  const I = [0, 1, 2].map((p) => [0, 1, 2].map((q) => items.reduce((s, i) => {
    const d = sub(i.com, com).map((x) => x * 1e-3), d2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
    return s + i.I[p][q] + (i.g / 1000) * ((p === q ? d2 : 0) - d[p] * d[q]);
  }, 0)));
  return { g, com, inertia: I };
}
