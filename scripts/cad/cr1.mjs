// CR-1: a contra-rotating unit made from two ordinary outrunners (a stand-in for a CRM2413-type motor), plus a lever thrust stand.
// Upper motor hangs shaft-down, lower motor stands shaft-up, both props between them. Two identical flat "spiders" are clamped
// on three M4 threaded rods with tube spacers, outside the prop disc. Millimetres, z up, z = 0 midway between the props.
import { Manifold, CrossSection, boxM, cylA, union, diff } from './lib.mjs';

export const T = 5;
export const VARIANTS = {
  five: { name: 'Mini: 5 inch props, 2200KV', propR: 63.5, gap: 30 },
  six: { name: '6 inch props, 2200KV', propR: 76.2, gap: 35 },
  ten: { name: '10 inch props, 1000KV', propR: 127, gap: 45 },
};
export const MOTOR = { d: 27.9, body: 27, baseToProp: 45 };   // base face to prop centre plane: MEASURE yours
export const ARMS = [90, 210, 330];
export const dims = (v) => { const V = VARIANTS[v]; const half = V.gap / 2 + MOTOR.baseToProp; return { ...V, rc: V.propR + 13, half, spacer: 2 * half, rod: 2 * half + 2 * T + 14 }; };
const polar = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];
const circle = (r, x = 0, y = 0) => CrossSection.circle(r, 72).translate([x, y]);
const rect = (x0, x1, y0, y1) => CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
export const HANG_BOLTS = [[-16, 0], [16, 0]];
const MOTOR_HOLES = [[8, 0], [-8, 0], [0, 9.5], [0, -9.5]];

export function spider(v) {
  const { rc } = dims(v);
  let s = circle(25);
  for (const a of ARMS) s = s.add(rect(0, rc, -9, 9).rotate(a)).add(circle(10, ...polar(rc, a)));
  s = s.offset(-6, 'Round', 2, 48).offset(6, 'Round', 2, 48).offset(6, 'Round', 2, 48).offset(-6, 'Round', 2, 48);
  s = s.subtract(circle(5));
  for (const [x, y] of MOTOR_HOLES) s = s.subtract(circle(1.7, x, y));
  for (const a of [45, 225]) s = s.subtract(circle(1.7, ...polar(18, a)));          // bolts to the stand arm or the vehicle
  for (const a of ARMS) s = s.subtract(circle(2.2, ...polar(rc, a)));
  return s;
}
// ------------------------------------------------------------------ lever thrust stand: a beam on a door hinge at the table edge
export const STAND = { arm: 230, beamW: 30 };
export function standBeam() {
  const L = STAND.arm;
  let s = rect(-L - 20, L, -STAND.beamW / 2, STAND.beamW / 2).add(circle(28, L, 0));
  for (const a of [45, 225]) { const [x, y] = polar(18, a); s = s.subtract(circle(1.7, L + x, y)); }
  return s.subtract(circle(7, L, 0)).subtract(circle(2.2, -L, 0));          // motor shaft clearance; M4 scale foot
}

export const LASER = () => [
  { id: 'spider-5in', qty: 2, t: T, cs: spider('five') },
  { id: 'spider-6in', qty: 2, t: T, cs: spider('six') },
  { id: 'spider-10in', qty: 2, t: T, cs: spider('ten') },
  { id: 'stand-beam', qty: 2, t: T, cs: standBeam() },
];

// ------------------------------------------------------------------ assembled solids for the viewer and the checks
export const propDisc = (v, s) => { const { propR, gap } = dims(v); return cylA('z', propR, s * gap / 2 - 4, s * gap / 2 + 4, 0, 0); };
const motor = (v, s) => { const { half, gap } = dims(v); return union([cylA('z', MOTOR.d / 2, s * (half - MOTOR.body), s * half, 0, 0), cylA('z', 3, s * (gap / 2 - 6), s * (half - MOTOR.body + 0.2), 0, 0)]); };
const blades = (v, s) => { const { propR, gap } = dims(v); const z = (s * gap) / 2; return union([cylA('z', 7, z - 4, z + 4, 0, 0), boxM(-propR, propR, -8, 8, z - 1.5, z + 1.5).rotate([0, 0, s > 0 ? 15 : 75])]); };
const hollow = (ro, ri, z0, z1, x, y) => diff(cylA('z', ro, z0, z1, x, y), [cylA('z', ri, z0 - 1, z1 + 1, x, y)]);

export function PARTS(v) {
  const { half, rc } = dims(v);
  const at = ARMS.map((a) => polar(rc, a));
  const plate = (z) => Manifold.extrude(spider(v), T).translate([0, 0, z]);
  const p = (id, name, color, explode, solid, desc) => ({ id, name, color, explode, solid, desc });
  return [
    p('spider-top', 'Top spider', 0xd9a441, [0, 0, 90], plate(half), 'Laser cut. The upper motor bolts under it; the stand or vehicle bolts on top.'),
    p('motor-top', 'Upper motor, shaft down', 0x9aa3af, [0, 0, 55], motor(v, 1), 'Bolted to the top spider with four M3.'),
    p('prop-top', 'Upper prop', 0x2b4cf2, [0, 0, 22], blades(v, 1), 'Pushes air down.'),
    p('prop-bottom', 'Lower prop', 0xe0562b, [0, 0, -22], blades(v, -1), 'Opposite hand to the upper prop. Pushes air down.'),
    p('motor-bottom', 'Lower motor, shaft up', 0x8d6e63, [0, 0, -55], motor(v, -1), 'Bolted to the bottom spider.'),
    p('spider-bottom', 'Bottom spider', 0xc98b2e, [0, 0, -90], plate(-half - T), 'Laser cut, same part as the top one.'),
    p('rods', 'M4 threaded rods (3)', 0x23252b, [0, 0, 0], union(at.map(([x, y]) => cylA('z', 2, -half - T - 7, half + T + 7, x, y))), 'Clamp the two spiders.'),
    p('spacers', 'Tube spacers (3)', 0x1f8a4c, [0, 0, 0], union(at.map(([x, y]) => hollow(4, 2.15, -half, half, x, y))), 'All three exactly the same length: they set the alignment.'),
    p('nuts', 'M4 nylock nuts (6)', 0xd6336c, [0, 0, 0], union(at.flatMap(([x, y]) => [hollow(4, 2.1, half + T, half + T + 5, x, y), hollow(4, 2.1, -half - T - 5, -half - T, x, y)])), 'Tighten evenly.'),
  ];
}
/** Smallest gap from either prop disc to the fixed structure. */
export function propClearance(v) {
  const solid = PARTS(v).filter((p) => !/^(motor|prop)/.test(p.id)).map((p) => p.solid);
  return Math.min(...[1, -1].flatMap((s) => solid.map((m) => propDisc(v, s).minGap(m, 60))));
}
