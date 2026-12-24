// The two builds with ordinary brushless motors: a stacked pair of 2212s turning opposite ways, on our own gimbals.
// "side" has servos beside the motor pulling upright rods; "top" has flat rods pulling two tall levers.
// Millimetres, z up, origin on the gimbal pivot. Groups as in rk1.mjs: 'fixed', 'ring', 'tube'.
//
// Fixed against the earlier versions of these two: deeper cage and deck arms, bearings on both axes, thicker levers, a
// wider stance, straight tubes tying the legs (the old ring arcs did not fit a print bed), the battery moved to the top
// of the stack so the centre of mass sits well above the pivot, and the same design checks as RK-1.
import { Manifold, CrossSection, boxM, cylA, union, diff } from './lib.mjs';
import { bar, at, blades } from './solids.mjs';
import { tip, solve } from '../../src/common/linkage.js';

export const LIMIT = 7;
export const MOTOR = { thrustN: 11.8 };   // both 2212s together on 3S with 6 x 4 props: 1.2 kg, an estimate (see the guide)
export const SERVO = { name: 'MG90S', kgcm: 2.2, secPer60: 0.1, mass: 14 };
export const FOOT_Z = -265, FOOT_R = 245, ROD_R = 75, CAGE_R = 92, GROUND = FOOT_Z - 14;
const PETG = 1.27, FILL = 0.7, CF = 1.6, D2R = Math.PI / 180;
const M3 = 1.7, PILOT = 1.25;
const LEG_AZ = [45, 135, 225, 315], CAGE_AZ = [0, 120, 240];
const sub = (a, b) => a.map((v, i) => v - b[i]);
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, k) => a.map((v) => v * k);
const len = (a) => Math.hypot(...a);
const ringZ = (ro, ri, z0, z1) => diff(cylA('z', ro, z0, z1), [cylA('z', ri, z0 - 1, z1 + 1)]);
const strap = (a, b, w, z0, h) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  return union([boxM(0, Math.hypot(dx, dy), -w / 2, w / 2, 0, h).rotate([0, 0, Math.atan2(dy, dx) / D2R]).translate([a[0], a[1], z0]),
    cylA('z', w / 2, z0, z0 + h, a[0], a[1]), cylA('z', w / 2, z0, z0 + h, b[0], b[1])]);
};
/** 683ZZ (3 x 7 x 3) on an axis, between r0 and r1 from the origin. */
const bearing = (axis, s, r0) => diff(cylA(axis, 3.45, s * r0, s * (r0 + 3)), [cylA(axis, 1.55, s * (r0 - 1), s * (r0 + 4))]);
const pocket = (axis, s, r0) => cylA(axis, 3.5, s * r0, s * (r0 + 3));

// ---------------------------------------------------------------- servos
const servoRaw = () => union([boxM(-27.5, -5, -6.1, 6.1, -16.9, 5.9), boxM(-12.5, -10, -6.1, 6.1, -21.8, 10.8), cylA('x', 2.4, -5.2, 0)]);
const place = (p, face) => (m) => m.rotate([0, 0, face]).translate(p);
const servo = (p, face) => place(p, face)(servoRaw());
/** Printed plate the servo ears screw to, with a foot reaching down to `to` (local z). */
function servoPlate(p, face, to) {
  const m = union([boxM(-15, -12.5, -9, 9, -25, 13), boxM(-15, -12.5, -9, 9, Math.min(to, -24), -24)]);
  return place(p, face)(diff(m, [boxM(-20, -5, -6.35, 6.35, -17.2, 6.2), cylA('x', 0.85, -20, -5, 0, -19.4), cylA('x', 0.85, -20, -5, 0, 8.4)]));
}

// ---------------------------------------------------------------- shared gimbal pieces
/** Motor carrier: a tube with a flange at the bottom; the upper motor screws under it through the cage plate. */
function carrier(z1, extra = [], cuts = []) {
  const z0 = -34;
  const m = union([ringZ(17, 14.5, z0, z1), cylA('z', 17, z0, z0 + 4), ...extra]);
  const holes = [[8, 0], [-8, 0], [0, 9.5], [0, -9.5]].map(([x, y]) => cylA('z', M3, z0 - 1, z0 + 6, x, y));
  const vents = [0, 90].map((a) => boxM(-6, 6, -20, 20, z0 + 12, z0 + 24).rotate([0, 0, a + 45]));
  return diff(m, [...holes, cylA('z', 4.5, z0 - 1, z0 + 6), ...vents, ...cuts]);
}
const Z0 = -34, Z_TOP = Z0 - 4, Z_BOT = Z0 - 82;            // carrier bottom; where the upper and lower motors mount
const motor = (z0) => union([cylA('z', 13.9, z0 - 27, z0), cylA('z', 3, z0 - 44, z0 - 26.8)]);
const PROP_D = 152.4;                                      // 6 inch
const prop = (z0, s) => diff(blades(PROP_D, z0 - 43, s), [cylA('z', 3, z0 - 52, z0 - 34)]);

// ---------------------------------------------------------------- pushrod drive (from the V6 top levers)
const link = (o) => ({ ...o, rod: len(sub(add3(o.at, mul(o.dir, o.r)), o.ear)) });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const eye = (L) => { const n = cross(L.dir, L.up); return bar(sub(L.ear, mul(n, 8)), add3(L.ear, mul(n, 8)), 0.85); };

function rings() {
  const ears = [45, 135, 225, 315].map((a) => union([cylA('z', 6, -5, 0, ...at(40, a, 0).slice(0, 2)), boxM(28.5, 40, -4, 4, -5, 0).rotate([0, 0, a])]));
  const outer = (seats) => diff(union([diff(union([ringZ(33, 28, -5, 5), ...ears]), [cylA('z', 28, -20, 20)]), ...seats]),
    [...[45, 135, 225, 315].map((a) => cylA('z', M3, -20, 20, ...at(40, a, 0).slice(0, 2))),
      ...[1, -1].flatMap((s) => [pocket('y', s, 28), cylA('y', 3, s * 30.5, s * 36)])]);
  const inner = diff(union([ringZ(25, 20, -5, 5), ...[1, -1].map((s) => cylA('y', 2, s * 24, s * 27.9))]),
    [...[1, -1].flatMap((s) => [pocket('x', s, 20), cylA('x', 3, s * 22.5, s * 27)]), ...[1, -1].map((s) => cylA('y', PILOT, s * 19, s * 30))]);
  return { outer, inner };
}
const bosses = () => [1, -1].map((s) => cylA('x', 4, s * 15.5, s * 19.6));
const pilots = () => [1, -1].map((s) => cylA('x', PILOT, s * 14, s * 21));

function gimbal(links, lugs, seats, carrierTop, aAt, aFace, bAt, bFace) {
  const R = rings();
  return {
    gimbal: [
      { id: 'base', name: 'Mounting ring with two servo seats', solid: R.outer(seats), group: 'fixed', printed: true, explode: [0, 0, 5] },
      { id: 'ring', name: 'Gimbal ring', solid: R.inner, group: 'ring', printed: true, explode: [0, 0, -18] },
      { id: 'carrier', name: 'Motor carrier with two levers', solid: carrier(carrierTop, [...bosses(), ...lugs], [...pilots(), ...links.map(eye)]), group: 'tube', printed: true, explode: [0, 0, -50], rot: [180, 0, 0] },
      { id: 'servo-a', name: `Servo A, ${SERVO.name}`, solid: servo(aAt, aFace), group: 'fixed', explode: [-45, 0, 30] },
      { id: 'servo-b', name: `Servo B, ${SERVO.name}`, solid: servo(bAt, bFace), group: 'fixed', explode: [0, -45, 30] },
      { id: 'bearings-frame', name: 'Bearings 3 x 7 x 3, ring axis (2)', solid: union([1, -1].map((s) => bearing('y', s, 28))), group: 'fixed', explode: [0, 40, 0] },
      { id: 'bearings-ring', name: 'Bearings 3 x 7 x 3, motor axis (2)', solid: union([1, -1].map((s) => bearing('x', s, 20))), group: 'ring', explode: [40, 0, -18] },
      { id: 'pins-frame', name: 'M3 pivot screws, ring axis (2)', solid: union([1, -1].map((s) => union([cylA('y', 1.5, s * 21, s * 31), cylA('y', 2.75, s * 31, s * 33.5)]))), group: 'ring', explode: [0, 60, -10] },
      { id: 'pins-ring', name: 'M3 pivot screws, motor axis (2)', solid: union([1, -1].map((s) => union([cylA('x', 1.5, s * 15, s * 23), cylA('x', 2.75, s * 23, s * 25.5)]))), group: 'tube', explode: [60, 0, -30] },
    ],
    links, solve: (ax, ay) => links.map((L) => solve(L, ax, ay)),
    deck: { z: -13, pts: LEG_AZ.map((a) => at(40, a, 0)) },
    joined: [['servo-a', 'base'], ['servo-b', 'base'], ['bearings-frame', 'base'], ['bearings-frame', 'pins-frame'], ['pins-frame', 'ring'], ['pins-frame', 'base'],
      ['bearings-ring', 'ring'], ['bearings-ring', 'pins-ring'], ['pins-ring', 'carrier'], ['pins-ring', 'ring'], ['deck', 'base'],
      ['horn0', 'servo-a'], ['horn1', 'servo-b'], ['horn0', 'rod0'], ['horn1', 'rod1'], ['rod0', 'carrier'], ['rod1', 'carrier']],
  };
}

// ---------------------------------------------------------------- side servos, upright rods (from V5)
function side() {
  const zs = 48;
  const links = [
    link({ at: [42, -19, zs], dir: [0, 1, 0], up: [0, 0, 1], r: 10, ear: [44.5, -5, 20] }),   // +x lever: tilts about Y
    link({ at: [19, 42, zs], dir: [-1, 0, 0], up: [0, 0, 1], r: 10, ear: [5, 44.5, 20] }),    // +y lever: tilts about X
  ];
  const lug = (ear, from) => union([bar(from, ear, 3.5), cylA('z', 3.5, ear[2] - 3, ear[2] + 3, ear[0], ear[1])]);
  const lugs = [lug([44.5, -5, 20], [15, 0, 20]), lug([5, 44.5, 20], [0, 15, 20])];
  const seats = [union([servoPlate(links[0].at, 0, -zs - 4), boxM(27, 33, -31, -10, -5, 0)]), union([servoPlate(links[1].at, 90, -zs - 4), boxM(10, 31, 27, 33, -5, 0)])];
  return gimbal(links, lugs, seats, 26, links[0].at, 0, links[1].at, 90);
}

// ---------------------------------------------------------------- tall levers, flat rods (from V6)
function topLever() {
  const z = 62;
  const links = [
    link({ at: [-40, -7, z - 16], dir: [0, 0, 1], up: [1, 0, 0], r: 16, ear: [0, -7, z] }),   // pulls along x: tilts about Y
    link({ at: [7, -40, z - 16], dir: [0, 0, 1], up: [0, 1, 0], r: 16, ear: [7, 0, z] }),     // pulls along y: tilts about X
  ];
  const levers = [bar([0, -13, 17], [0, -7, z + 4], 4), bar([13, 0, 17], [7, 0, z + 4], 4)];
  const aAt = [-43, -7, z - 16], bAt = [7, -43, z - 16];
  const seats = [union([servoPlate(aAt, 0, -aAt[2] - 4), boxM(-58, -28, -14, 0, -5, 0)]), union([servoPlate(bAt, 90, -bAt[2] - 4), boxM(0, 14, -58, -28, -5, 0)])];
  return gimbal(links, levers, seats, 20, aAt, 0, bAt, 90);
}

// ---------------------------------------------------------------- airframe
const DECK_H = 8;
const legSlope = (z) => (z - FOOT_Z) / (FOOT_R - ROD_R);                                   // mm down per mm out
function deck({ z, pts }) {
  const corners = LEG_AZ.map((a) => at(ROD_R, a, 0));
  const solid = union([...corners.map((c, i) => strap(c, corners[(i + 1) % 4], 9, z, DECK_H)), ...pts.map((p, i) => strap(p, corners[i], 11, z, DECK_H)),
    ...corners.map(([x, y]) => cylA('z', 10, z - 8, z + DECK_H, x, y))]);
  return diff(solid, [...pts.map(([x, y]) => cylA('z', M3, z - 5, z + 14, x, y)), ...corners.map(([x, y]) => cylA('z', 3.05, z - 4, z + 14, x, y)),
    ...LEG_AZ.map((a) => bar(at(ROD_R + 1, a, z - 1), at(ROD_R + 24, a, z - 1 - 23 * legSlope(z)), 4.1))]);
}
/** A stack plate on the four rods, lightened. */
function plate(z, cuts = []) {
  const corners = LEG_AZ.map((a) => at(ROD_R, a, 0)), s = (ROD_R - 4) * Math.SQRT1_2;
  const solid = union([boxM(-s, s, -s, s, z, z + 3), ...corners.map(([x, y], i) => union([cylA('z', 7, z, z + 3, x, y), strap([x, y], at(s, LEG_AZ[i], 0), 10, z, 3)]))]);
  return diff(solid, [...corners.map(([x, y]) => cylA('z', 3.05, z - 1, z + 4, x, y)), ...cuts]);
}
const slot = (x, y, w, h, z) => boxM(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 1, z + 4);
/** Cage plate, 10 mm deep: the motor seats on a 4 mm web, the three arms carry the carbon tubes. */
function cagePlate(mountZ, upper) {
  const z0 = upper ? mountZ - 6 : mountZ, z1 = z0 + 10;                  // the upper plate hangs under the carrier
  const solid = union([cylA('z', 18, z0, z1), ...CAGE_AZ.map((a) => strap([0, 0], at(CAGE_R, a, 0), 12, z0, 10)), ...CAGE_AZ.map((a) => cylA('z', 6.5, z0, z1, ...at(CAGE_R, a, 0).slice(0, 2)))]);
  const recess = upper ? cylA('z', 15, z0 - 1, mountZ) : cylA('z', 15, mountZ + 4, z1 + 1);
  return diff(solid, [recess, ...[[8, 0], [-8, 0], [0, 9.5], [0, -9.5]].map(([x, y]) => cylA('z', M3, z0 - 1, z1 + 1, x, y)), cylA('z', 4.5, z0 - 1, z1 + 1),
    ...CAGE_AZ.map((a) => cylA('z', 2.55, z0 - 1, z1 + 1, ...at(CAGE_R, a, 0).slice(0, 2))),
    ...CAGE_AZ.map((a) => boxM(24, 80, -3.5, 3.5, z0 + 3, z1 + 1).rotate([0, 0, a]))]);   // channel: keeps the depth, drops the weight
}

const PLATE_Z = [112, 176, 252];

export function build(kind) {
  const m = kind === 'side' ? side() : topLever();
  const P = [];
  const addPart = (id, name, color, mat, group, solid, g, from, explode, o = {}) => P.push({ id, name, color, mat, group, solid, g, from, explode, printed: false, desc: '', ...o });
  const print = (id, name, color, group, solid, explode, o = {}) => addPart(id, name, color, 'print', group, solid, +((solid.volume() / 1000) * PETG * FILL).toFixed(1), 'print', explode, { printed: true, ...o });
  const tube = (l, r, ri) => (Math.PI * (r * r - ri * ri) * l * CF) / 1000;
  const DARK = 0x23262b, BODY = 0x2b2f36, ACC = 0xd8321e, BLUE = 0x1d4e89, METAL = 0xb9c0c9;

  for (const p of m.gimbal) {
    if (p.printed) print(p.id, p.name, p.id === 'ring' || p.id === 'carrier' ? ACC : BODY, p.group, p.solid, p.explode, { desc: p.desc || '', rot: p.rot });
    else if (p.id.startsWith('servo')) addPart(p.id, p.name, BLUE, 'anodised', p.group, p.solid, SERVO.mass, 'datasheet', p.explode);
    else addPart(p.id, p.name, METAL, 'metal', p.group, p.solid, p.id.startsWith('bearing') ? (p.id.startsWith('bearings') ? 1 : 0.5) : 1.2, 'catalogue', p.explode);
  }

  // ---- motor cage and propellers
  print('cage-top', 'Cage plate, upper', ACC, 'tube', cagePlate(Z_TOP, true), [0, 0, -80], { desc: 'Under the motor carrier; the upper motor screws through both.' });
  print('cage-bottom', 'Cage plate, lower', ACC, 'tube', cagePlate(Z_BOT, false), [0, 0, -185]);
  const struts = union(CAGE_AZ.map((a) => cylA('z', 2.5, Z_BOT, Z_TOP + 4, ...at(CAGE_R, a, 0).slice(0, 2))));
  addPart('cage-struts', 'Cage tubes, 5 mm carbon (3)', DARK, 'carbon', 'tube', struts, 3 * tube(Z_TOP - Z_BOT + 4, 2.5, 1.5), 'computed', [90, 0, -110]);
  addPart('motor', 'Upper motor, 2212 class', 0x9aa3af, 'anodised', 'tube', motor(Z_TOP), 55, 'catalogue', [0, 0, -115]);
  addPart('motor-lower', 'Lower motor, opposite rotation', 0x9aa3af, 'anodised', 'tube', motor(Z_BOT), 55, 'catalogue', [0, 0, -220]);
  for (const [id, name, z0, s, ex] of [['prop', 'Upper propeller, 6 x 4', Z_TOP, 1, -150], ['prop-lower', 'Lower propeller, 6 x 4 reverse', Z_BOT, -1, -255]]) {
    addPart(id, name, s > 0 ? 0x17181b : 0x3a3d44, 'prop', 'tube', prop(z0, s), 7, 'catalogue', [0, 0, ex], { sweep: cylA('z', PROP_D / 2, z0 - 48, z0 - 38, 0, 0, 96), spin: s });
  }

  // ---- structure
  const dz = m.deck.z;
  print('deck', 'Deck frame', BODY, 'fixed', deck(m.deck), [0, 0, dz > 0 ? 70 : -25], { desc: 'Carries the gimbal, four legs and four stack rods.' });
  const legEnds = (a) => [at(ROD_R + 2, a, dz - 2 * legSlope(dz)), at(FOOT_R, a, FOOT_Z)];
  const legs = union(LEG_AZ.map((a) => bar(...legEnds(a), 4, 3)));
  addPart('legs', 'Legs, carbon tube 8/6 mm (4)', DARK, 'carbon', 'fixed', legs, 4 * tube(len(sub(...legEnds(45))), 4, 3), 'computed', [0, 0, -60]);
  const feet = union(LEG_AZ.map((a) => { const [x, y] = at(FOOT_R, a, 0); return diff(union([cylA('z', 13, GROUND, GROUND + 4, x, y), cylA('z', 6.5, GROUND + 2, FOOT_Z + 8, x, y)]), [bar(...legEnds(a), 4.1)]); }));
  print('feet', 'Feet (4), print in TPU', DARK, 'fixed', feet, [0, 0, -110], { qty: 4 });
  // the legs are tied by four straight tubes in printed clamps, below the lower propeller
  const tieZ = Z_BOT - 62;
  const tieR = ROD_R + 2 + ((dz - 2 * legSlope(dz) - tieZ) / (dz - 2 * legSlope(dz) - FOOT_Z)) * (FOOT_R - ROD_R - 2);
  const ties = LEG_AZ.map((a) => [at(tieR, a, tieZ), at(tieR, a + 90, tieZ)]);
  const cut = 5.5;                                                          // each end stops short of the leg in its clamp
  const tieEnds = ties.map(([a, b]) => { const u = sub(b, a).map((v) => v / len(sub(b, a))); return [add3(a, mul(u, cut)), sub(b, mul(u, cut))]; });
  const tieBars = union(tieEnds.map(([a, b]) => bar(a, b, 2.5, 1.5)));
  const clamps = union(LEG_AZ.map((a) => diff(Manifold.sphere(8.5, 32).translate(at(tieR, a, tieZ)), [bar(...legEnds(a), 4.05), ...ties.map(([p, q]) => bar(p, q, 2.55))])));
  print('tie-clamps', 'Leg tie clamps (4)', ACC, 'fixed', clamps, [0, 0, -150], { qty: 4 });
  addPart('ties', 'Leg ties, carbon tube 5/3 mm (4)', DARK, 'carbon', 'fixed', tieBars, 4 * tube(len(sub(...tieEnds[0])), 2.5, 1.5), 'computed', [0, 0, -170]);
  const rods = union(LEG_AZ.map((a) => cylA('z', 3, dz - 4, PLATE_Z[2] + 12, ...at(ROD_R, a, 0).slice(0, 2))));
  addPart('rods', 'Stack rods, 6 mm carbon tube (4)', DARK, 'carbon', 'fixed', rods, 4 * tube(PLATE_Z[2] + 16 - dz, 3, 2), 'computed', [0, 0, 40]);
  const [z1, z2, z3] = PLATE_Z;
  print('plate-esc', 'Plate 1: ESCs and regulator', BODY, 'fixed', plate(z1, [slot(0, 0, 14, 40, z1)]), [0, 0, 100]);
  print('plate-brain', 'Plate 2: ESP32 and IMU', BODY, 'fixed', plate(z2, [-1, 1].flatMap((i) => [-1, 1].map((j) => cylA('z', PILOT, z2 - 1, z2 + 4, i * 22, j * 11)))), [0, 0, 160]);
  print('plate-battery', 'Plate 3: battery, on top', BODY, 'fixed', plate(z3, [slot(-24, 0, 4, 24, z3), slot(24, 0, 4, 24, z3)]), [0, 0, 220], { desc: 'The battery sits high to lift the centre of mass above the gimbal.' });

  // ---- electronics and power
  addPart('escs', 'ESCs, 30 A (2), and regulator', 0x111827, 'pcb', 'fixed', union([boxM(-30, -6, -26, 26, z1 + 3, z1 + 11), boxM(6, 30, -26, 26, z1 + 3, z1 + 11)]), 70, 'assumed', [0, 0, 125]);
  addPart('electronics', 'ESP32 DevKit and IMU', 0x14532d, 'pcb', 'fixed', union([boxM(-26, 26, -14, 14, z2 + 3, z2 + 9), boxM(-9, 9, 16, 34, z2 + 3, z2 + 6)]), 13, 'catalogue', [0, 0, 250]);
  addPart('battery', 'Battery, 3S 1300 mAh', 0x0f766e, 'wrap', 'fixed', boxM(-36, 36, -18, 18, z3 + 3, z3 + 29), 115, 'assumed', [0, 0, 280]);
  const wire = (pts, r) => union(pts.slice(1).map((p, i) => bar(pts[i], p, r, 0, 8)));
  addPart('wires', 'Wiring, with a slack loop to each motor', ACC, 'rubber', 'fixed', union([wire([[34, 0, z3 + 10], [56, 0, z2], [28, 0, z1 + 8]], 1.6), wire([[-20, 26, z1 + 6], [-66, 26, 40], [-60, 26, dz - 4]], 1.3)]), 30, 'assumed', [70, 0, 80], { soft: true });
  addPart('hardware', 'Screws and nuts', METAL, 'metal', 'fixed', union(LEG_AZ.flatMap((a) => PLATE_Z.map((z) => ringZ(5, 3.05, z + 3, z + 5).translate(at(ROD_R, a, 0))))), 25, 'assumed', [0, 0, 0], { soft: true });

  const joined = [...m.joined, ['deck', 'legs'], ['deck', 'rods'], ['legs', 'rods'], ['legs', 'feet'], ['legs', 'tie-clamps'], ['ties', 'tie-clamps'], ['rods', 'plate-esc'], ['rods', 'plate-brain'], ['rods', 'plate-battery'],
    ['plate-esc', 'escs'], ['plate-brain', 'electronics'], ['plate-battery', 'battery'], ['carrier', 'cage-top'], ['carrier', 'motor'], ['cage-top', 'motor'], ['cage-top', 'cage-struts'],
    ['cage-bottom', 'cage-struts'], ['cage-bottom', 'motor-lower'], ['motor', 'prop'], ['motor-lower', 'prop-lower']];
  return { parts: P, joined, links: m.links, solve: m.solve };
}

export const horn = (L, s) => union([bar(L.at, tip(L, s), 2), cylA('z', 3, -1.2, 1.2).translate(L.at)]);
export const rodSolid = (a, b, trim = 5) => { const d = sub(b, a), k = trim / len(d); return bar(add3(a, mul(d, k)), sub(b, mul(d, k)), 0.75); };
