// RK-1 (revision B): the main vehicle. Millimetres, z up, origin on the gimbal pivot.
//
// Propulsion is one contra-rotating motor with concentric shafts, so both propellers turn on one axis and no cage is
// needed. The motor hangs in a two-axis gimbal near its own centre of mass and two servos tilt it through pushrods
// with ball links (no gears). Above the gimbal: four carbon rods carry the battery, power, flight computer,
// navigation and antenna plates. Four outriggers and legs, triangulated by braces to the battery plate, stand it up.
//
// Parts have a group: 'fixed', 'ring' (turns about Y), 'tube' (turns about X inside the ring), as in mech.mjs.
import { Manifold, CrossSection, boxM, cylA, union, diff } from './lib.mjs';
import { bar, at, blades } from './solids.mjs';
import { tip, solve } from '../../src/common/linkage.js';

export const LIMIT = 7;                                  // mechanical tilt limit per axis, degrees

/** The bought motor. Envelope, thrust and mounting from the maker's listings; prop spacing is not published. */
export const MOTOR = {
  name: 'Himax CR2816-1100 contra-rotating', d: 27.8, len: 65, mass: 164, bcd: 43,
  thrustN: 19.2,                                         // 69 oz static, both props, 3S (maker's figure, not measured here)
  props: [{ id: 'prop-rear', d: 228.6, z: -48, s: -1, label: '9 x 7 in, reverse' }, { id: 'prop-front', d: 254, z: -78, s: 1, label: '10 x 5 in' }],
  z0: -22.5,                                             // bottom of the motor body; the pivot sits 10 mm below its middle
};
export const SERVO = { name: 'KST X10 Mini', w: 10, len: 30, h: 30, mass: 23, kgcm: 6.8, secPer60: 0.09 };
export const EAR_R = 46, HORN_R = 20;                    // lever radius on the motor carrier and on the servo
export const FOOT_Z = -262, FOOT_R = 262, KNEE_R = 185, ROD = 46, GROUND = FOOT_Z - 12;
export const PLATES = { power: 70, battery: 100, avionics: 165, nav: 225, top: 296 };
export const PRINT_FILL = 0.7, PETG = 1.27;              // assumed: printed mass = volume x density x fill
const CF = 1.6;                                          // carbon tube density, g/cm3

const CORNERS = [45, 135, 225, 315];
const ringZ = (ro, ri, z0, z1) => diff(cylA('z', ro, z0, z1), [cylA('z', ri, z0 - 1, z1 + 1)]);
const rodXY = CORNERS.map((a) => [Math.sign(Math.cos((a * Math.PI) / 180)) * ROD, Math.sign(Math.sin((a * Math.PI) / 180)) * ROD]);
const rodR = Math.SQRT2 * ROD;
/** 2.8 mm pilot for an M3 clamp screw, from the corner into the rod. */
const clamps = (z) => CORNERS.map((a) => bar(at(rodR, a, z), at(rodR + 16, a, z), 1.4));
const mirrorXY = (m) => m.mirror([1, -1, 0]);            // swap x and y

/** Pushrods. Each servo is fixed to the frame; its ear is on the motor carrier. */
export const LINKS = [
  { at: [EAR_R, -HORN_R, 8], dir: [0, 1, 0], up: [0, 0, 1], r: HORN_R, ear: [EAR_R, 0, 44.5] },   // tilts about Y
  { at: [-HORN_R, EAR_R, 8], dir: [1, 0, 0], up: [0, 0, 1], r: HORN_R, ear: [0, EAR_R, 44.5] },   // tilts about X
].map((L) => ({ ...L, rod: Math.hypot(...L.ear.map((v, i) => v - (L.at[i] + L.dir[i] * L.r))) }));

// ---------------------------------------------------------------- printed parts
function frame() {
  const plate = diff(Manifold.extrude(CrossSection.square([96, 96], true).offset(10, 'Round', 2, 64), 12).translate([0, 0, -6]), [cylA('z', 38, -8, 8)]);
  // outrigger sockets at the corners
  const sockets = CORNERS.map((a) => bar(at(52, a, 0), at(88, a, 0), 6.5));
  // servo cheek and ledge for the servo that hangs outside the +x side (mirrored for +y)
  const x0 = EAR_R + 3, y0 = -HORN_R - 5, y1 = -HORN_R + 5;               // the servo case
  const seat = union([boxM(x0 + 9, x0 + 31, y1 + 0.2, y1 + 3.5, -15, 6), boxM(x0 + 9, x0 + 31, y0 - 6.5, y1 + 3.5, -15, -12.2),
    boxM(x0 + 5, x0 + 11, y0 - 3.5, y1 + 3.5, -15, 6)]);
  let m = union([plate, ...sockets, seat, mirrorXY(seat)]);
  const window = union([boxM(x0 - 0.2, x0 + 30.2, y0 - 0.2, y1 + 0.2, -12.2, 30),                  // room for the servo case
    boxM(EAR_R - 3.5, x0, -HORN_R - 5, 5, 0, 30)]);                                                  // and for the horn
  const rodPath = cylA('z', 5, -20, 60, EAR_R, 0);                        // the pushrod passes here
  const clampPilots = clampScrews(0.8, -16, -12);                           // M2 into the ledge
  return diff(m, [window, mirrorXY(window), rodPath, mirrorXY(rodPath), clampPilots, mirrorXY(clampPilots),
    ...rodXY.map(([x, y]) => cylA('z', 4.05, -20, 20, x, y)),
    ...CORNERS.map((a) => bar(at(70, a, 0), at(96, a, 0), 4.05)),
    ...CORNERS.map((a) => cylA('z', 1.4, -8, 8, ...at(76, a, 0).slice(0, 2))),            // M3 clamp on each outrigger
    ...[1, -1].map((s) => cylA('y', 3.5, s * 38, s * 41.2)), ...[1, -1].map((s) => cylA('y', 1.6, s * 36, s * 62))]);
}

/** Screw positions of a servo clamp, on the +x servo. */
function clampScrews(r, z0, z1) {
  return union([EAR_R + 15, EAR_R + 29].map((x) => cylA('z', r, z0, z1, x, -HORN_R - 9.2)));
}
/** Holds a servo against its seat wall: a foot screwed to the ledge, a face on the case and a lip over the top. */
function servoClamp() {
  const x0 = EAR_R + 3, y0 = -HORN_R - 5;
  const m = union([boxM(x0 + 9, x0 + 29, y0 - 6.5, y0 - 0.2, -12.2, -9.8), boxM(x0 + 9, x0 + 29, y0 - 2.4, y0 - 0.2, -12.2, 20), boxM(x0 + 9, x0 + 29, y0 - 0.2, y0 + 3, 18.2, 20)]);
  return diff(m, [clampScrews(1.1, -14, -8)]);
}

/** Gimbal ring: carries the motor carrier on X bearings and turns in the frame on two Y trunnions. */
function ring() {
  const body = union([ringZ(33, 27, -5, 5), ...[1, -1].map((s) => cylA('y', 4, s * 31, s * 37.6))]);
  return diff(body, [...[1, -1].map((s) => cylA('x', 3.5, s * 28.6, s * 31.8)), ...[1, -1].map((s) => cylA('x', 1.6, s * 25, s * 36)),
    ...[1, -1].map((s) => cylA('y', 1.5, s * 28, s * 40))]);                       // pressed steel pins
}

/** Motor carrier: bolts to the motor's 43 mm circle on top, two straps down to the pivot, two pushrod ears. */
function carrier() {
  const z0 = MOTOR.z0 + MOTOR.len;                                         // top of the motor
  const top = diff(cylA('z', 27, z0, z0 + 4), [cylA('z', 6, z0 - 1, z0 + 5),
    ...CORNERS.map((a) => cylA('z', 1.75, z0 - 1, z0 + 5, ...at(MOTOR.bcd / 2, a, 0).slice(0, 2)))]);
  const straps = [1, -1].map((s) => boxM(Math.min(s * 17, s * 21.5), Math.max(s * 17, s * 21.5), -7, 7, -5, z0 + 0.1));
  const bosses = [1, -1].map((s) => cylA('x', 4, s * 21, s * 26.6));
  // Each ear has a web under it: a plain 5 mm rod would reach yield if a jammed servo pushed at stall torque
  // (scripts/fea/gimbal.py). The web stops short of the ball so the pushrod can swing.
  const web = boxM(21, EAR_R - 5, -2.5, 2.5, 35, 46.5);
  const ears = [bar([22, 0, 44.5], [EAR_R, 0, 44.5], 2.5), bar([0, 22, 44.5], [0, EAR_R, 44.5], 2.5), web, mirrorXY(web)];
  const balls = [cylA('z', 3, 42.5, 46.5, EAR_R, 0), cylA('z', 3, 42.5, 46.5, 0, EAR_R)];
  return diff(union([top, ...straps, ...bosses, ...ears, ...balls]), [cylA('z', MOTOR.d / 2 + 0.3, MOTOR.z0 - 1, z0),
    ...[1, -1].map((s) => cylA('x', 1.5, s * 19, s * 30))]);
}

/** A stack plate on the four rods, lightened, with a central wire hole. */
function plate(z, t = 3, cuts = [], extra = []) {
  const s = 33;
  const solid = union([boxM(-s - 9, s + 9, -s - 9, s + 9, z, z + t), ...CORNERS.map((a) => bar(at(40, a, z + t / 2), at(rodR, a, z + t / 2), t / 2 + 4).intersect(boxM(-60, 60, -60, 60, z, z + t))),
    ...rodXY.map(([x, y]) => cylA('z', 8, z - 2, z + t + 2, x, y)), ...extra]);
  return diff(solid, [cylA('z', 10, z - 3, z + t + 3), ...rodXY.map(([x, y]) => cylA('z', 4.05, z - 5, z + t + 5, x, y)), ...clamps(z + t / 2), ...cuts]);
}
const slot = (x, y, w, h, z) => boxM(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 3, z + 8);
const holes = (z, pts, r = 7) => pts.map(([x, y]) => cylA('z', r, z - 3, z + 8, x, y));

const BRACE_TOP = 101.5, braceA = (a) => at(rodR + 9, a, BRACE_TOP), braceB = (a) => at(KNEE_R - 4, a, 7.5);
const braceLug = (a) => union([bar(at(rodR - 2, a, BRACE_TOP), at(rodR + 10, a, BRACE_TOP), 4.5)]);

/** Knee joint: takes the outrigger, the leg and the brace. */
function knee(a) {
  const k = at(KNEE_R, a, 0);
  const body = union([Manifold.sphere(10, 32).translate(k), bar(at(KNEE_R - 16, a, 0), k, 7), bar(k, at(KNEE_R + 6, a, -20), 7),
    bar(at(KNEE_R - 10, a, 8), at(KNEE_R - 2, a, 2), 5.5)]);
  return diff(body, [bar(at(KNEE_R - 30, a, 0), at(KNEE_R - 3, a, 0), 4.05), legBar(a, 4.05), bar(braceA(a), braceB(a).map((v, i) => v + 0.3 * (v - braceA(a)[i])), 2.6)]);
}
const legEnds = (a) => [at(KNEE_R + 1.5, a, -5), at(FOOT_R, a, FOOT_Z + 4)];
const legBar = (a, r, ri = 0) => bar(...legEnds(a), r, ri);
const foot = (a) => diff(union([cylA('z', 14, GROUND, GROUND + 5, ...at(FOOT_R, a, 0).slice(0, 2)), cylA('z', 7, GROUND + 4, FOOT_Z + 14, ...at(FOOT_R, a, 0).slice(0, 2))]), [legBar(a, 4.05)]);

/** Antenna arms and mast base on the top plate. */
function topPlate() {
  const z = PLATES.top;
  const arms = [1, -1].map((s) => union([boxM(Math.min(s * 40, s * 90), Math.max(s * 40, s * 90), -8, 8, z, z + 3), cylA('z', 18, z, z + 3, s * 90, 0)]));
  return plate(z, 3, [cylA('z', 4, z - 1, z + 4, 0, 26)], arms);
}

// ---------------------------------------------------------------- bought parts
const servoX = () => union([boxM(EAR_R + 3, EAR_R + 33, -HORN_R - 5, -HORN_R + 5, -12, 18), cylA('x', 3, EAR_R, EAR_R + 3.2, -HORN_R, 8)]);
const board = (w, d, z, x = 0, y = 0) => boxM(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + 1.6);
const chip = (w, d, h, z, x, y) => boxM(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h);
const standoffs = (z, h, pts) => union(pts.map(([x, y]) => cylA('z', 2.5, z, z + h, x, y)));
const rect = (hx, hy) => [[hx, hy], [hx, -hy], [-hx, hy], [-hx, -hy]];

/** Every part: { id, name, color, mat, group, solid, g (grams), from, explode, printed, desc, soft, sweep }. */
export function build() {
  const P = [];
  const add = (id, name, color, mat, group, solid, g, from, explode, o = {}) => P.push({ id, name, color, mat, group, solid, g, from, explode, printed: false, desc: '', ...o });
  const print = (id, name, color, group, solid, explode, desc, o = {}) =>
    add(id, name, color, 'print', group, solid, +((solid.volume() / 1000) * PETG * PRINT_FILL).toFixed(1), 'print', explode, { printed: true, desc, ...o });
  const tube = (a, b, r, ri) => Math.PI * (r * r - ri * ri) * Math.hypot(...a.map((v, i) => v - b[i])) * CF / 1000;
  const DARK = 0x23262b, BODY = 0x2b2f36, ACC = 0xd8321e, PCB = 0x14532d, BLUE = 0x1d4e89, METAL = 0xb9c0c9, GOLD = 0xc9a227;

  // ---- gimbal
  print('frame', 'Gimbal frame with servo seats', BODY, 'fixed', frame(), [0, 0, 0], 'Holds the gimbal, both servos, the four rods and the four outriggers. One print.');
  print('ring', 'Gimbal ring', ACC, 'ring', ring(), [0, 0, -40], 'Turns about Y in the frame and carries the motor carrier about X.');
  print('carrier', 'Motor carrier with two ball-link levers', ACC, 'tube', carrier(), [0, 0, -80], 'Bolts to the motor on its 43 mm circle. Levers at 40 mm radius.');
  add('pins-ring', 'Steel dowel pins 3 mm, motor axis (2)', METAL, 'metal', 'tube', union([1, -1].map((s) => cylA('x', 1.5, s * 19, s * 31.5))), 1.4, 'computed', [0, 0, -60]);
  add('pins-frame', 'Steel dowel pins 3 mm, ring axis (2)', METAL, 'metal', 'ring', union([1, -1].map((s) => cylA('y', 1.5, s * 28.5, s * 41))), 1.4, 'computed', [0, 0, -20]);
  add('bearings-ring', 'Bearings 3 x 7 x 3, motor axis (2)', METAL, 'metal', 'ring', union([1, -1].map((s) => diff(cylA('x', 3.45, s * 28.7, s * 31.7), [cylA('x', 1.55, s * 27, s * 33)]))), 1, 'catalogue', [40, 0, -40]);
  add('bearings-frame', 'Bearings 3 x 7 x 3, ring axis (2)', METAL, 'metal', 'fixed', union([1, -1].map((s) => diff(cylA('y', 3.45, s * 38.1, s * 41.1), [cylA('y', 1.55, s * 37, s * 42)]))), 1, 'catalogue', [0, 40, -20]);
  add('servo-a', `Servo, ${SERVO.name} (axis Y)`, BLUE, 'anodised', 'fixed', servoX(), SERVO.mass, 'datasheet', [90, 0, 10]);
  add('servo-b', `Servo, ${SERVO.name} (axis X)`, BLUE, 'anodised', 'fixed', mirrorXY(servoX()), SERVO.mass, 'datasheet', [0, 90, 10]);

  print('servo-clamps', 'Servo clamps (2)', ACC, 'fixed', union([servoClamp(), mirrorXY(servoClamp())]), [0, 0, 45], 'Hold each servo in its seat with two M2 screws.', { qty: 2 });

  // ---- propulsion
  const mz = MOTOR.z0;
  add('motor', `Motor, ${MOTOR.name}`, DARK, 'anodised', 'tube', union([cylA('z', MOTOR.d / 2, mz, mz + MOTOR.len), cylA('z', 4.75, mz - 30, mz)]), MOTOR.mass - 6, 'datasheet', [0, 0, -140]);
  add('motor-band', 'Motor bell bands', ACC, 'anodised', 'tube', union([ringZ(14.2, MOTOR.d / 2, mz + 6, mz + 12), ringZ(14.2, MOTOR.d / 2, mz + 48, mz + 52)]), 0, 'datasheet', [0, 0, -140]);
  add('shaft', 'Inner shaft, 4 mm', METAL, 'metal', 'tube', diff(cylA('z', 2, -86, mz), [cylA('z', 4.75, mz - 30, mz)]), 6, 'assumed', [0, 0, -170]);
  for (const [i, p] of MOTOR.props.entries()) {
    add(p.id, `Propeller ${p.label}`, i ? 0x17181b : 0x3a3d44, 'prop', 'tube', diff(blades(p.d, p.z, p.s), [cylA('z', i ? 2 : 4.75, p.z - 9, p.z + 9)]), i ? 21 : 17, 'assumed', [0, 0, -200 - i * 40],
      { sweep: cylA('z', p.d / 2, p.z - 7, p.z + 7, 0, 0, 96), spin: p.s });
  }

  add('spinner', 'Prop nut and nose cone', ACC, 'anodised', 'tube', Manifold.cylinder(13, 0.8, 6, 32).translate([0, 0, -98]).add(cylA('z', 6, -85.2, -85)), 3, 'assumed', [0, 0, -270]);

  // ---- structure
  print('plate-power', 'Plate 1: ESCs and regulator', BODY, 'fixed', plate(PLATES.power, 3, holes(PLATES.power, rect(22, 0))), [0, 0, 60], '');
  print('plate-battery', 'Plate 2: battery, brace anchors and flow-sensor tie', BODY, 'fixed',
    diff(plate(PLATES.battery, 3, [slot(-30, 0, 4, 24, PLATES.battery), slot(30, 0, 4, 24, PLATES.battery)], CORNERS.map(braceLug)), CORNERS.map((a) => bar(braceA(a), braceB(a), 2.55))), [0, 0, 100], 'The four braces to the knees end here.');
  print('plate-avionics', 'Plate 3: flight computer', BODY, 'fixed', plate(PLATES.avionics, 3, holes(PLATES.avionics, rect(0, 36).concat([[36, 0], [-36, 0]]), 6)), [0, 0, 170], '');
  print('plate-nav', 'Plate 4: navigation and radio', BODY, 'fixed', plate(PLATES.nav, 3, holes(PLATES.nav, [[0, 34], [0, -34]], 6)), [0, 0, 230], '');
  print('plate-top', 'Top plate with antenna arms', ACC, 'fixed', topPlate(), [0, 0, 300], '180 mm between the two antenna centres gives the GNSS a heading baseline.');
  const rods = union(rodXY.map(([x, y]) => diff(cylA('z', 4, -6, PLATES.top + 5, x, y), [cylA('z', 3, -10, PLATES.top + 9, x, y)])));
  add('rods', 'Stack rods, carbon tube 8/6 mm (4)', DARK, 'carbon', 'fixed', rods, 4 * tube([0, 0, -6], [0, 0, PLATES.top + 5], 4, 3), 'computed', [0, 0, 40]);
  const outs = CORNERS.map((a) => [at(70, a, 0), at(KNEE_R - 3, a, 0)]);
  add('outriggers', 'Outriggers, carbon tube 8/6 mm (4)', DARK, 'carbon', 'fixed', union(outs.map(([a, b]) => bar(a, b, 4, 3))), outs.reduce((s, [a, b]) => s + tube(a, b, 4, 3), 0), 'computed', [0, 0, -30]);
  add('legs', 'Legs, carbon tube 8/6 mm (4)', DARK, 'carbon', 'fixed', union(CORNERS.map((a) => legBar(a, 4, 3))), 4 * tube(...legEnds(45), 4, 3), 'computed', [0, 0, -100]);
  add('braces', 'Braces, carbon tube 5/3 mm (4)', DARK, 'carbon', 'fixed', union(CORNERS.map((a) => bar(braceA(a), braceB(a), 2.5, 1.5))), 4 * tube(braceA(45), braceB(45), 2.5, 1.5), 'computed', [0, 0, 20]);
  print('knees', 'Knee joints (4)', ACC, 'fixed', union(CORNERS.map(knee)), [0, 0, -30], 'Outrigger, leg and brace meet here.', { qty: 4 });
  print('feet', 'Feet (4), print in TPU', DARK, 'fixed', union(CORNERS.map(foot)), [0, 0, -170], 'Soft feet take the touchdown.', { qty: 4 });

  // ---- power
  const zp = PLATES.power + 3;
  const esc = (y) => union([board(48, 24, zp, 0, y), chip(30, 18, 6, zp + 1.6, -3, y), ...[-18, -12].map((x) => cylA('z', 4, zp + 1.6, zp + 14, x + 34, y))]);
  add('escs', 'Two ESCs, 30 A', 0x111827, 'pcb', 'fixed', union([esc(25), esc(-25)]), 56, 'assumed', [0, -80, 60]);
  add('bec', 'Servo regulator, 8.4 V', ACC, 'pcb', 'fixed', union([board(22, 16, zp, -27, 0), chip(12, 10, 6, zp + 1.6, -27, 0)]), 14, 'assumed', [-80, 0, 60]);
  const zb = PLATES.battery + 3;
  add('battery', 'Battery, 3S 2200 mAh', 0x0f766e, 'wrap', 'fixed', boxM(-52, 52, -17, 17, zb, zb + 26), 185, 'assumed', [0, 110, 90]);
  add('strap', 'Battery straps', ACC, 'rubber', 'fixed', union([-30, 30].map((x) => diff(boxM(x - 9, x + 9, -18.5, 18.5, PLATES.battery + 3, zb + 27.5), [boxM(x - 10, x + 10, -17, 17, PLATES.battery, zb + 26)]))), 4, 'assumed', [0, 110, 130]);
  add('led-ring', 'Status light ring', 0xe8f1ff, 'glow', 'fixed', diff(Manifold.revolve(CrossSection.circle(2.6, 16).translate([rodR, 0]), 128).translate([0, 0, 142]), [rods]), 8, 'assumed', [0, 0, 130]);

  // ---- avionics
  const za = PLATES.avionics + 3, ab = za + 6;
  add('carrier-board', 'Flight-computer carrier board', PCB, 'pcb', 'fixed', union([standoffs(za, 6, rect(34, 22)), board(78, 56, ab)]), 18, 'assumed', [0, 0, 190]);
  add('teensy', 'Teensy 4.1', 0x166534, 'pcb', 'fixed', union([board(61, 18, ab + 4, 0, 8), standoffs(ab + 1.6, 2.4, [[-27, 8], [27, 8]]), chip(12, 12, 2, ab + 5.6, 0, 8), chip(9, 8, 4, ab + 5.6, -27, 8)]), 8, 'catalogue', [0, -90, 210]);
  add('imu', 'IMU, ICM-42688-P, on the thrust axis', BLUE, 'pcb', 'fixed', union([board(20, 16, ab + 1.6, 0, -13), chip(4, 3, 1.2, ab + 3.2, 0, -13)]), 3, 'catalogue', [0, 90, 210]);
  const zn = PLATES.nav + 3;
  const gnss = (y) => union([standoffs(zn, 4, rect(17, 8).map(([a, b]) => [a, b + y])), board(44, 24, zn + 4, 0, y), chip(17, 17, 3, zn + 5.6, -6, y), chip(8, 6, 5, zn + 5.6, 18, y)]);
  add('gnss', 'Two RTK GNSS receivers (position and heading)', 0x7f1d1d, 'pcb', 'fixed', union([gnss(17), gnss(-17)]), 30, 'assumed', [0, 0, 250]);
  add('radio', 'ExpressLRS receiver and telemetry', 0x111827, 'pcb', 'fixed', union([board(16, 24, zn, -30, 0), chip(10, 10, 3, zn + 1.6, -30, 0)]), 6, 'assumed', [-90, 0, 240]);
  const zt = PLATES.top + 3;
  add('antennas', 'GNSS antennas (2)', 0x17181b, 'rubber', 'fixed', union([1, -1].map((s) => union([cylA('z', 17, zt, zt + 12, s * 90, 0), cylA('z', 15, zt + 12, zt + 17, s * 90, 0)]))), 40, 'assumed', [0, 0, 350]);
  add('mast', 'Radio antenna mast and buzzer', 0x17181b, 'rubber', 'fixed', union([cylA('z', 7, zt, zt + 8, 0, 26), cylA('z', 3, zt + 8, zt + 75, 0, 26), cylA('z', 9, zt, zt + 7, 0, -24)]), 10, 'assumed', [0, 0, 380]);
  const fk = at(KNEE_R - 22, 225, -14);
  add('flow', 'Optical flow and rangefinder, looking down', 0x1f2937, 'pcb', 'fixed', diff(union([boxM(fk[0] - 11, fk[0] + 11, fk[1] - 11, fk[1] + 11, -18, -10), boxM(fk[0] - 3, fk[0] + 3, fk[1] - 3, fk[1] + 3, -11, -4.1)]), [knee(225), ...CORNERS.map((a) => legBar(a, 4))]), 8, 'assumed', [-60, -60, -60]);

  // ---- wiring (soft: routed by hand, not part of the fit checks)
  const wire = (pts, r = 1.1) => {                                        // a smooth curve through the points
    const q = [pts[0], ...pts, pts[pts.length - 1]], path = [];
    for (let i = 1; i < q.length - 2; i++) for (let k = 0; k < 5; k++) {
      const t = k / 5, c = [0, 1, 2].map((j) => 0.5 * (2 * q[i][j] + (q[i + 1][j] - q[i - 1][j]) * t + (2 * q[i - 1][j] - 5 * q[i][j] + 4 * q[i + 1][j] - q[i + 2][j]) * t * t + (3 * q[i][j] - q[i - 1][j] - 3 * q[i + 1][j] + q[i + 2][j]) * t * t * t));
      path.push(c);
    }
    path.push(pts[pts.length - 1]);
    return union(path.slice(1).map((p, i) => union([bar(path[i], p, r, 0, 8), Manifold.sphere(r, 8).translate(p)])));
  };
  add('wires-motor', 'Motor leads (service loop at the gimbal)', GOLD, 'rubber', 'fixed', union([-1, 0, 1].flatMap((i) => [1, -1].map((s) => wire([[s * 14, s * 25 + i * 3, zp + 4], [-20 + i * 3, s * 22, 62], [-22 + i * 3, s * 14, 54], [-8 + i * 3, s * 6, 47]])))), 18, 'assumed', [-70, 0, 0], { soft: true });
  add('wires-power', 'Battery and signal wiring', ACC, 'rubber', 'fixed', union([wire([[52, 5, zb + 12], [57, 10, 100], [30, 26, zp + 6]], 1.6), wire([[52, -5, zb + 12], [57, -10, 100], [30, -26, zp + 6]], 1.6),
    wire([[-38, 20, zp + 8], [-44, 24, 120], [-40, 26, ab + 2]]), wire([[-34, -20, ab + 2], [-42, -28, 200], [-20, -20, zn + 6]]), wire([[20, 17, zn + 8], [44, 8, 262], [90, 0, zt - 4]]), wire([[20, -17, zn + 8], [44, -8, 262], [-20, -4, 280], [-90, 0, zt - 4]])]), 22, 'assumed', [70, 0, 90], { soft: true });
  add('hardware', 'Screws, nuts, inserts and ball links', METAL, 'metal', 'fixed', union([...rodXY.flatMap(([x, y]) => [PLATES.power, PLATES.battery, PLATES.avionics, PLATES.nav, PLATES.top].map((z) => ringZ(6.2, 4.05, z + 5, z + 7.5).translate([x, y, 0])))]), 45, 'assumed', [0, 0, 0], { soft: true });
  return P;
}

/** Pairs that touch or seat into each other by design. */
export const JOINED = [['motor', 'carrier'], ['motor', 'shaft'], ['shaft', 'spinner'], ['spinner', 'prop-front'], ['shaft', 'prop-front'], ['motor', 'prop-rear'], ['motor-band', 'motor'],
  ['carrier', 'bearings-ring'], ['ring', 'bearings-ring'], ['ring', 'bearings-frame'], ['frame', 'bearings-frame'], ['frame', 'ring'],
  ['pins-ring', 'carrier'], ['pins-ring', 'bearings-ring'], ['pins-ring', 'ring'], ['pins-frame', 'ring'], ['pins-frame', 'bearings-frame'], ['pins-frame', 'frame'],
  ['servo-clamps', 'servo-a'], ['servo-clamps', 'servo-b'], ['servo-clamps', 'frame'], ['horn0', 'servo-a'], ['horn1', 'servo-b'], ['horn0', 'rod0'], ['horn1', 'rod1'], ['rod0', 'carrier'], ['rod1', 'carrier']];

export const solveAll = (ax, ay) => LINKS.map((L) => solve(L, ax, ay));
export const horn = (L, s) => union([bar(L.at, tip(L, s), 2.2), cylA('x', 4, -1.2, 1.2).rotate([0, 0, L.dir[0] ? 90 : 0]).translate(L.at), Manifold.sphere(2.8, 16).translate(tip(L, s))]);
/** Pushrod with the ball-link ends trimmed off, as used for clearance. */
export const rodSolid = (a, b, r = 1.2, trim = 4) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), u = d.map((v) => v / l); return bar(a.map((v, i) => v + u[i] * trim), b.map((v, i) => v - u[i] * trim), r); };

export { tip, solve };
