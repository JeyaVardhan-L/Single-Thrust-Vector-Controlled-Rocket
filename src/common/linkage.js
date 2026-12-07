// Servo horn + rod geometry for the V3 to V7 mechanisms. Used by the CAD (scripts/cad/mech.mjs) and by web/model.html.
const D2R = Math.PI / 180;

/** A point on the motor carrier after tilting: about X (ax) on the carrier, then about Y (ay) with the ring. */
export function rot(p, ax, ay) {
  const a = ax * D2R, b = ay * D2R;
  const x = p[0], y = p[1] * Math.cos(a) - p[2] * Math.sin(a), z = p[1] * Math.sin(a) + p[2] * Math.cos(a);
  return [x * Math.cos(b) + z * Math.sin(b), y, -x * Math.sin(b) + z * Math.cos(b)];
}
/** Horn tip for servo angle s. L: {at: pivot, dir: arm direction at centre, up: direction it moves, r: arm length}. */
export function tip(L, s) {
  const c = Math.cos(s * D2R) * L.r, n = Math.sin(s * D2R) * L.r;
  return L.at.map((v, i) => v + L.dir[i] * c + L.up[i] * n);
}
/** Servo angle that keeps the rod at its length (L.rod, to L.ear on the carrier) for the given tilt. */
export function solve(L, ax, ay) {
  const ear = rot(L.ear, ax, ay);
  const err = (s) => Math.hypot(...tip(L, s).map((v, i) => v - ear[i])) - L.rod;
  let s = 0;
  for (let i = 0; i < 30; i++) { const e = err(s), d = (err(s + 0.01) - e) / 0.01; if (Math.abs(d) < 1e-6) break; s -= e / d; }
  return { deg: s, error: Math.abs(err(s)), tip: tip(L, s), ear };
}
