// V3 to V7: five small two-axis TVC mechanisms steering one 28 mm class motor. Millimetres, z up, pivot at the origin.
// Parts have a group: 'fixed', 'ring' (turns about Y), 'tube' (turns about X inside the ring). Pushrods and horns are solved per pose.
import { Manifold, CrossSection, boxM, cylA, union, diff, gearProfile } from './lib.mjs';
import { tip, solve } from '../../src/common/linkage.js';
export { tip, solve };

export const LIMIT = 8;
const D2R = Math.PI / 180;
const M3 = 1.7, PILOT = 1.25;
const add = (a, b) => a.map((v, i) => v + b[i]);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mul = (a, k) => a.map((v) => v * k);
const len = (a) => Math.hypot(...a);

const ringZ = (ro, ri, z0, z1) => diff(cylA('z', ro, z0, z1, 0, 0), [cylA('z', ri, z0 - 1, z1 + 1, 0, 0)]);
/** Round bar between two points. */
export function bar(a, b, r) {
  const d = sub(b, a), l = len(d);
  const tilt = (Math.acos(d[2] / l) * 180) / Math.PI, az = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
  return cylA('z', r, 0, l, 0, 0).rotate([0, tilt, az]).translate(a);
}
/** Motor carrier: a tube with a flange at the bottom; the motor bolts under it, shaft and prop pointing down. */
function carrier(z0, z1, extra = [], cuts = []) {
  const base = cylA('z', 17, z0, z0 + 4, 0, 0);
  const m = union([ringZ(17, 14.5, z0, z1), base, ...extra]);
  const holes = [[8, 0], [-8, 0], [0, 9.5], [0, -9.5]].map(([x, y]) => cylA('z', M3, z0 - 1, z0 + 6, x, y));
  const vents = [0, 90].map((a) => boxM(-6, 6, -20, 20, z0 + 12, z0 + 24).rotate([0, 0, a + 45]));
  return diff(m, [...holes, cylA('z', 4.5, z0 - 1, z0 + 6, 0, 0), ...vents, ...cuts]);
}
export const motorBelow = (z0) => union([cylA('z', 13.9, z0 - 27, z0, 0, 0), cylA('z', 3, z0 - 44, z0 - 26.8, 0, 0)]);
export const propBelow = (z0, inch = 5) => union([cylA('z', 6, z0 - 46, z0 - 40, 0, 0), boxM(-12.7 * inch, 12.7 * inch, -7, 7, z0 - 44, z0 - 42).rotate([0, 0, 20])]);

// ---------------------------------------------------------------- servos
/** MG90S-size servo. Shaft axis +x, horn mounting face at x = 0, long side of the case running downwards. */
function servoRaw() {
  return union([boxM(-27.5, -5, -6.1, 6.1, -16.9, 5.9), boxM(-12.5, -10, -6.1, 6.1, -21.8, 10.8), cylA('x', 2.4, -5.2, 0, 0, 0)]);
}
/** at = horn pivot, face = azimuth the shaft points to (degrees), flip = long side upwards. */
const placeServo = (at, face, flip) => (m) => (flip ? m.rotate([180, 0, 0]) : m).rotate([0, 0, face]).translate(at);
export const servo = (at, face, flip = false) => placeServo(at, face, flip)(servoRaw());
/** Printed plate that the servo ears screw to, with a foot reaching down (or up) to `to` (local z). */
export function servoPlate(at, face, to, flip = false) {
  const m = union([boxM(-15, -12.5, -9, 9, -25, 13), boxM(-15, -12.5, -9, 9, Math.min(to, -24), -24)]);
  const cut = diff(m, [boxM(-20, -5, -6.35, 6.35, -17.2, 6.2), cylA('x', 0.85, -20, -5, 0, -19.4), cylA('x', 0.85, -20, -5, 0, 8.4)]);
  return placeServo(at, face, flip)(cut);
}

// ---------------------------------------------------------------- rings and pivots used by V3, V5 and V6
const R = { ring: [25, 20], base: [33, 28], h: 5 };
const tubeBosses = () => [1, -1].map((s) => cylA('x', 4, s * 15.5, s * 19.6, 0, 0));
const tubePilots = () => [1, -1].map((s) => cylA('x', PILOT, s * 14, s * 21, 0, 0));
function innerRing(extra = [], cuts = []) {
  return diff(union([ringZ(...R.ring, -R.h, R.h), ...extra]), [
    ...[1, -1].map((s) => cylA('x', M3, s * 18, s * 27, 0, 0)), ...[1, -1].map((s) => cylA('y', PILOT, s * 19, s * 27, 0, 0)), ...cuts]);
}
export const MOUNT = [45, 135, 225, 315].map((a) => [40 * Math.cos(a * D2R), 40 * Math.sin(a * D2R)]);
function baseRing(extra = [], cuts = []) {
  const ears = MOUNT.map(([x, y]) => union([cylA('z', 6, -R.h, 0, x, y), boxM(28.5, 40, -4, 4, -R.h, 0).rotate([0, 0, (Math.atan2(y, x) * 180) / Math.PI])]));
  const m = diff(union([ringZ(...R.base, -R.h, R.h), ...ears]), [cylA('z', R.base[1], -20, 20, 0, 0)]);
  return diff(union([m, ...extra]), [...[1, -1].map((s) => cylA('y', M3, s * 26, s * 36, 0, 0)), ...MOUNT.map(([x, y]) => cylA('z', M3, -20, 20, x, y)), ...cuts]);
}

const P = (id, name, color, group, solid, explode, printed = false, desc = '') => ({ id, name, color, group, solid, explode, printed, desc });
const COL = { tube: 0x1f6f9e, ring: 0xd9d9de, base: 0x6b7280, gear: 0xc92a2a, bracket: 0xf08c00, servo: 0x2b4cf2, motor: 0x9aa3af, prop: 0xe0562b, arm: 0x37b24d };
const propulsion = (z0) => [P('motor', 'Motor (28 mm class)', COL.motor, 'tube', motorBelow(z0), [0, 0, -45], false, 'Bolts under the carrier with four M3.'),
  P('prop', 'Propeller, 5 inch', COL.prop, 'tube', propBelow(z0), [0, 0, -70], false, 'Pushes air down.')];

// ---------------------------------------------------------------- V3: curved gear sectors above the gimbal
export const G3 = { module: 1.5, sector: 48, pinion: 16, backlash: 0.3 };
const rs = (G3.module * G3.sector) / 2, rp = (G3.module * G3.pinion) / 2;
/** Arc rack in the x-z plane (turning about y), teeth outward and up, on two spokes so both ends are supported. */
function sectorXZ(w) {
  const gear = Manifold.extrude(CrossSection.ofPolygons([gearProfile(G3.sector, G3.module, G3.backlash).pts]), w);
  const pts = [[0, 0]];
  for (let i = 0; i <= 24; i++) { const a = (90 - 24 + (48 * i) / 24) * D2R; pts.push([60 * Math.cos(a), 60 * Math.sin(a)]); }
  const arc = diff(gear.intersect(Manifold.extrude(CrossSection.ofPolygons([pts]), w + 2).translate([0, 0, -1])), [cylA('z', rs - 7, -2, w + 2, 0, 0)]);
  return arc.rotate([90, 0, 0]);                                    // gear axis -> -y, angle 90 deg -> +z
}
const spoke = (y0, y1, x) => bar([x, (y0 + y1) / 2, 3], [x * 0.98, (y0 + y1) / 2, Math.sqrt((rs - 5) ** 2 - x * x)], 2.4);
const pinion3 = (w) => diff(Manifold.extrude(CrossSection.ofPolygons([gearProfile(G3.pinion, G3.module, G3.backlash).pts]), w).rotate([0, 0, 360 / G3.pinion / 2]),
  [cylA('z', 2.5, -1, w + 1, 0, 0)]).rotate([90, 0, 0]);
function v3() {
  const zc = rs + rp, w = 5;
  // outer axis (about Y): sector fixed to the ring at y = -22.5, pinion servo on the base ring
  const ringSector = union([sectorXZ(w).translate([0, -20, 0]), spoke(-25, -20, 12), spoke(-25, -20, -12), boxM(-12.5, 12.5, -24.5, -20.5, 2, 6)]);
  // inner axis (about X): sector fixed to the carrier, in the y-z plane at x = +11, pinion servo on the ring
  const tubeSector = union([sectorXZ(w).translate([0, w / 2, 0]).rotate([0, 0, 90]).translate([8, 0, 0]),
    ...[10, -10].map((y) => bar([8, y, 20], [8, y * 1.05, Math.sqrt((rs - 5) ** 2 - y * y)], 2.4))]);
  const aAt = [0, -25.4, zc], bAt = [11, 0, zc];
  const pa = pinion3(w).translate([0, -20, zc]);
  const pb = pinion3(w).translate([0, w / 2, 0]).rotate([0, 0, 90]).translate([8, 0, zc]);
  const sa = servo([0, -25.4, zc], 90);
  const sb = servo([11, 0, zc], 180);
  const baseBracket = union([servoPlate(aAt, 90, -zc + 2), boxM(-8, 8, -42, -31, -R.h, -R.h + 6), boxM(-6, 6, -42.5, -38, -R.h, zc - 22)]);
  const ringBracket = union([servoPlate(bAt, 180, -zc + 8), boxM(20.5, 26, -6, 6, 3, 8), boxM(23.5, 26, -6, 6, 5, zc - 22)]);
  return {
    parts: [
      P('base', 'Mounting ring + outer servo post', COL.base, 'fixed', union([baseRing(), baseBracket]), [0, 0, 20], true, 'Four M3 holes on an 80 mm circle.'),
      P('ring', 'Gimbal ring + inner servo post', COL.ring, 'ring', innerRing([ringBracket]), [0, 0, 0], true, 'Turns on two M3 screws.'),
      P('carrier', 'Motor carrier', COL.tube, 'tube', carrier(-34, 18, tubeBosses(), tubePilots()), [0, 0, -30], true),
      P('sector-outer', 'Outer curved gear, 48 teeth', COL.gear, 'ring', ringSector, [0, -40, 25], true, 'Supported at both ends by two spokes.'),
      P('sector-inner', 'Inner curved gear, 48 teeth', 0xa61e4d, 'tube', tubeSector, [35, 0, 35], true),
      P('pinion-a', 'Outer pinion, 16 teeth', COL.arm, 'fixed', pa, [0, -30, 45], true),
      P('pinion-b', 'Inner pinion, 16 teeth', 0x862e9c, 'ring', pb, [20, 0, 55], true),
      P('servo-a', 'Servo A (outer)', COL.servo, 'fixed', sa, [0, -60, 20]),
      P('servo-b', 'Servo B (inner)', 0x1c3fb0, 'ring', sb, [60, 0, 30]),
      ...propulsion(-34),
    ],
    spins: [{ id: 'pinion-a', at: [0, 0, zc], axis: 'y', of: 'ay', ratio: -G3.sector / G3.pinion }, { id: 'pinion-b', at: [0, 0, zc], axis: 'x', of: 'ax', ratio: -G3.sector / G3.pinion }],
    joined: [['pinion-a', 'sector-outer'], ['pinion-b', 'sector-inner'], ['servo-a', 'base'], ['servo-b', 'ring'], ['pinion-a', 'servo-a'], ['pinion-b', 'servo-b'], ['sector-outer', 'ring'], ['sector-inner', 'carrier'], ['motor', 'carrier'], ['motor', 'prop']],
    servoDeg: (ax, ay) => [(G3.sector / G3.pinion) * ay, (G3.sector / G3.pinion) * ax],
  };
}

// ---------------------------------------------------------------- V4: direct drive in a hanging yoke
function v4() {
  const top = union([boxM(-20, 20, -42, 42, 40, 45), ...[1, -1].map((s) => boxM(-11, 11, Math.min(s * 33, s * 38), Math.max(s * 33, s * 38), -23, 41))]);
  const yoke = diff(top, [cylA('y', M3, -45, -25, 0, 0), boxM(-6.35, 6.35, 28, 45, -17.2, 6.2), ...[[14, 20], [-14, 20], [14, -20], [-14, -20]].map(([x, y]) => cylA('z', M3, 30, 55, x, y)),
    cylA('y', 0.85, 25, 45, 0, -19.4), cylA('y', 0.85, 25, 45, 0, 8.4)]);
  const sa = servo([0, 28, 0], 270);                                   // shaft points to -y, into the ring
  const sb = servo([22.5, 0, 0], 180);                                 // on the ring, shaft towards -x, into the carrier
  const hubA = diff(cylA('y', 6, 24.9, 27.9, 0, 0), [cylA('y', 2.4, 20, 30, 0, 0)]);
  const bracketB = diff(union([boxM(32, 37.5, -9, 9, -25, 13), boxM(24, 37.5, -9, -6.5, -9, 5), boxM(24, 37.5, 6.5, 9, -9, 5)]),
    [boxM(10, 50, -6.35, 6.35, -17.2, 6.2), cylA('x', 0.85, 25, 45, 0, -19.4), cylA('x', 0.85, 25, 45, 0, 8.4)]);
  const hubB = diff(cylA('x', 3.4, 17, 22.3, 0, 0), [cylA('x', PILOT, 10, 25, 0, 0)]);
  const ring = diff(innerRing([bracketB, hubA]), [cylA('x', 4, 17, 28, 0, 0)]);
  return {
    parts: [
      P('base', 'Hanging yoke', COL.base, 'fixed', yoke, [0, 0, 45], true, 'Top plate with two arms; carries servo A on the outer axis.'),
      P('ring', 'Gimbal ring + inner servo seat', COL.ring, 'ring', ring, [0, 0, 0], true),
      P('carrier', 'Motor carrier', COL.tube, 'tube', carrier(-34, 18, [cylA('x', 4, -19.6, -15.5, 0, 0), cylA('x', 4, 15.5, 17, 0, 0)], [cylA('x', PILOT, -21, -14, 0, 0)]), [0, 0, -35], true),
      P('hub-b', 'Inner drive hub', COL.gear, 'tube', hubB, [30, 0, -20], true, 'Screws to the servo horn and keys into the carrier.'),
      P('servo-a', 'Servo A (outer, direct)', COL.servo, 'fixed', sa, [0, 55, 15]),
      P('servo-b', 'Servo B (inner, direct)', 0x1c3fb0, 'ring', sb, [60, 0, 0]),
      ...propulsion(-34),
    ],
    joined: [['servo-a', 'base'], ['servo-a', 'ring'], ['servo-b', 'ring'], ['hub-b', 'carrier'], ['hub-b', 'servo-b'], ['hub-b', 'ring'], ['motor', 'carrier'], ['motor', 'prop']],
    servoDeg: (ax, ay) => [ay, ax],
  };
}

// ---------------------------------------------------------------- pushrod mechanisms: V5, V6, V7
const link = (o) => ({ ...o, rod: len(sub(add(o.at, mul(o.dir, o.r)), o.ear)) });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** 1.7 mm hole for the Z-bend, parallel to the servo shaft. */
const eye = (L) => { const n = cross(L.dir, L.up); return bar(sub(L.ear, mul(n, 8)), add(L.ear, mul(n, 8)), 0.85); };
const lug = (ear, from) => union([bar(from, ear, 2.2), cylA('z', 2.6, ear[2] - 2.6, ear[2] + 2.6, ear[0], ear[1])]);

function v5() {
  // two servos standing beside the carrier, short upright rods to lugs on the carrier
  const zs = 48;
  const links = [
    link({ at: [42, -17, zs], dir: [0, 1, 0], up: [0, 0, 1], r: 12, ear: [44.5, -5, 20] }),   // +x lug: steers about Y
    link({ at: [17, 42, zs], dir: [-1, 0, 0], up: [0, 0, 1], r: 12, ear: [5, 44.5, 20] }),    // +y lug: steers about X
  ];
  const lugs = [lug([44.5, -5, 20], [15, 0, 20]), lug([5, 44.5, 20], [0, 15, 20])];
  const baseA = union([servoPlate(links[0].at, 0, -zs - 4), boxM(27, 33, -26, -8, -R.h, 0)]);
  const baseB = union([servoPlate(links[1].at, 90, -zs - 4), boxM(8, 26, 27, 33, -R.h, 0)]);
  return {
    parts: [
      P('base', 'Mounting ring + two servo posts', COL.base, 'fixed', union([baseRing(), baseA, baseB]), [0, 0, 5], true),
      P('ring', 'Gimbal ring', COL.ring, 'ring', innerRing(), [0, 0, -18], true),
      P('carrier', 'Motor carrier with two lugs', COL.tube, 'tube', carrier(-34, 26, [...tubeBosses(), ...lugs], [...tubePilots(), ...links.map(eye)]), [0, 0, -50], true),
      P('servo-a', 'Servo A', COL.servo, 'fixed', servo(links[0].at, 0), [45, 0, 30]),
      P('servo-b', 'Servo B', 0x1c3fb0, 'fixed', servo(links[1].at, 90), [0, 45, 30]),
      ...propulsion(-34),
    ],
    links,
    joined: [['servo-a', 'base'], ['servo-b', 'base'], ['motor', 'carrier'], ['motor', 'prop']],
  };
}

function v6() {
  // servos on a high bridge, horizontal rods to two upright levers on top of the carrier
  const z = 62;
  const links = [
    link({ at: [-40, -7, z - 16], dir: [0, 0, 1], up: [1, 0, 0], r: 16, ear: [0, -7, z] }),   // pulls along x: about Y
    link({ at: [7, -40, z - 16], dir: [0, 0, 1], up: [0, 1, 0], r: 16, ear: [7, 0, z] }),     // pulls along y: about X
  ];
  const levers = [bar([0, -13, 17], [0, -7, z + 3], 2.8), bar([13, 0, 17], [7, 0, z + 3], 2.8)];
  const bridge = (at, face, foot) => union([servoPlate(at, face, -at[2] - 4), ...foot]);
  const aAt = [-43, -7, z - 16], bAt = [7, -43, z - 16];
  const baseA = bridge(aAt, 0, [boxM(-58, -28, -14, 0, -R.h, 0)]);
  const baseB = bridge(bAt, 90, [boxM(0, 14, -58, -28, -R.h, 0)]);
  return {
    parts: [
      P('base', 'Mounting ring + two high servo seats', COL.base, 'fixed', union([baseRing(), baseA, baseB]), [0, 0, 5], true),
      P('ring', 'Gimbal ring', COL.ring, 'ring', innerRing(), [0, 0, -18], true),
      P('carrier', 'Motor carrier with two levers', COL.tube, 'tube', carrier(-34, 20, [...tubeBosses(), ...levers], [...tubePilots(), ...links.map(eye)]), [0, 0, -50], true),
      P('servo-a', 'Servo A', COL.servo, 'fixed', servo(aAt, 0), [-45, 0, 30]),
      P('servo-b', 'Servo B', 0x1c3fb0, 'fixed', servo(bAt, 90), [0, -45, 30]),
      ...propulsion(-34),
    ],
    links,
    joined: [['servo-a', 'base'], ['servo-b', 'base'], ['motor', 'carrier'], ['motor', 'prop']],
  };
}

function v7() {
  // a flexing neck instead of rings; servos on the top disc, two long thin rods down to lugs on the carrier
  const top = 40;                                                         // top disc underside; neck from carrier top (-22) to here, pivot at 0
  const disc = diff(cylA('z', 40, top, top + 5, 0, 0), [cylA('z', 3, 0, 60, 30, 0), cylA('z', 3, 0, 60, 0, 30), boxM(24, 36, -4, 4, 0, 60), boxM(-4, 4, 24, 36, 0, 60),
    ...MOUNT.map(([x, y]) => cylA('z', M3, 0, 60, x * 0.85, y * 0.85))]);
  const neck = union([cylA('z', 11, -22, -18, 0, 0), cylA('z', 3.2, -19, top - 3, 0, 0), cylA('z', 11, top - 4, top, 0, 0)]);
  const zs = top + 28;
  const links = [
    link({ at: [30, -10, zs], dir: [0, 1, 0], up: [0, 0, 1], r: 10, ear: [30, 0, -45] }),
    link({ at: [10, 30, zs], dir: [-1, 0, 0], up: [0, 0, 1], r: 10, ear: [0, 30, -45] }),
  ];
  const lugs = [lug([30, 0, -45], [15, 0, -45]), lug([0, 30, -45], [0, 15, -45])];
  const seatA = union([servoPlate([27, -10, zs], 0, top + 5 - zs), boxM(12, 15, -19, -1, top + 4, top + 8)]);
  const seatB = servoPlate([10, 27, zs], 90, top + 5 - zs);
  const cap = diff(cylA('z', 17, -22, -18, 0, 0), [cylA('z', 11.2, -30, -10, 0, 0)]);
  return {
    parts: [
      P('base', 'Top disc with two servo seats', COL.base, 'fixed', union([disc, seatA, seatB]), [0, 0, 20], true),
      P('neck', 'Flexing neck', COL.gear, 'fixed', neck, [0, 0, -10], true, 'The pivot: it bends. Print in nylon or PETG, solid, and replace if it whitens.'),
      P('carrier', 'Motor carrier with two lugs', COL.tube, 'tube', diff(union([carrier(-70, -22, lugs), cap]), links.map(eye)), [0, 0, -45], true),
      P('servo-a', 'Servo A', COL.servo, 'fixed', servo([27, -10, zs], 0), [45, 0, 40]),
      P('servo-b', 'Servo B', 0x1c3fb0, 'fixed', servo([10, 27, zs], 90), [0, 45, 40]),
      ...propulsion(-70),
    ],
    links,
    joined: [['base', 'neck'], ['neck', 'carrier'], ['servo-a', 'base'], ['servo-b', 'base'], ['motor', 'carrier'], ['motor', 'prop']],
  };
}

export const INFO = {
  v3: { name: 'Curved-gear gimbal', text: 'Two curved gear racks above the gimbal, driven by small pinions (3 : 1).', build: v3 },
  v4: { name: 'Direct-drive yoke', text: 'Each servo shaft sits on its own gimbal axis: no gears and no rods (1 : 1).', build: v4 },
  v5: { name: 'Side-servo pushrod gimbal', text: 'Servos stand beside the motor and pull short upright rods.', build: v5 },
  v6: { name: 'Top-lever pushrod gimbal', text: 'Long levers on the motor carrier, pulled by flat rods from high servo seats.', build: v6 },
  v7: { name: 'Flexing-neck thruster', text: 'The motor hangs on a bending neck and is pulled by two long thin rods.', build: v7 },
};
export const servoDegrees = (m, ax, ay) => (m.servoDeg ? m.servoDeg(ax, ay) : m.links.map((L) => solve(L, ax, ay).deg));
export const horn = (L, s) => union([bar(L.at, tip(L, s), 2), cylA('z', 3, -1.2, 1.2, 0, 0).translate(L.at)]);

/** Overlaps over the tilt range. Rods and horns are placed as the linkage solves. Also reports servo travel and linkage error. */
export function check(id, step = LIMIT) {
  const m = typeof id === 'string' ? INFO[id].build() : id, joined = new Set(m.joined.flatMap(([a, b]) => [a + '/' + b, b + '/' + a]));
  const issues = {}, travel = [0, 0];
  let linkError = 0;
  const pose = (p, ax, ay) => {
    let s = p.solid;
    const spin = (m.spins || []).find((q) => q.id === p.id);
    if (spin) { const r = [0, 0, 0]; r['xyz'.indexOf(spin.axis)] = spin.ratio * (spin.of === 'ax' ? ax : ay); s = s.translate(mul(spin.at, -1)).rotate(r).translate(spin.at); }
    if (p.group === 'tube') return s.rotate([ax, 0, 0]).rotate([0, ay, 0]);
    if (p.group === 'ring') return s.rotate([0, ay, 0]);
    return s;
  };
  for (let ax = -LIMIT; ax <= LIMIT; ax += step) for (let ay = -LIMIT; ay <= LIMIT; ay += step) {
    const bodies = m.parts.filter((p) => p.id !== 'neck').map((p) => [p.id, pose(p, ax, ay)]);
    const solved = (m.links || []).map((L) => solve(L, ax, ay));
    solved.forEach((q, i) => { linkError = Math.max(linkError, q.error); travel[i] = Math.max(travel[i], Math.abs(q.deg)); const d = sub(q.ear, q.tip), k = 5 / len(d); bodies.push(['rod' + i, bar(add(q.tip, mul(d, k)), sub(q.ear, mul(d, k)), 0.8)]); });
    if (m.servoDeg) m.servoDeg(ax, ay).forEach((v, i) => { travel[i] = Math.max(travel[i], Math.abs(v)); });
    const bb = bodies.map(([, s]) => s.boundingBox());
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const [a, A] = [bodies[i][0], bb[i]], [b, B] = [bodies[j][0], bb[j]];
      if (joined.has(a + '/' + b)) continue;
      if ([0, 1, 2].some((k) => A.max[k] < B.min[k] || B.max[k] < A.min[k])) continue;
      const v = bodies[i][1].intersect(bodies[j][1]).volume();
      const gears = /pinion/.test(a + b) && /sector/.test(a + b);
      if (v > (gears ? 8 : 2)) issues[a + ' / ' + b] = Math.max(issues[a + ' / ' + b] || 0, +v.toFixed(1));
    }
  }
  return { issues, travel: travel.map((v) => +v.toFixed(1)), linkError };
}
export { boxM, union };
