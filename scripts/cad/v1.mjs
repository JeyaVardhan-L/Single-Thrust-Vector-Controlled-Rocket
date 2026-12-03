// V1: the original look (three stack plates, four splayed legs, coaxial pair below) on mechanics that forgive a rough build.
//  * a contra-rotating motor pair on a two-axis gimbal (the layout flown by the E-Rocket testbed, arXiv 2512.06535)
//  * both servos fixed to the gimbal frame, each driving one axis through an adjustable pushrod with a ball joint at both ends:
//    ball joints do not bind when parts are crooked, the rod length absorbs position errors, the pivots (not the servos) carry thrust
//  * legs and stack are carbon rods in printed sockets 16 mm deep: rod lengths may be several millimetres wrong
// Millimetres, z up, ground at 0, origin on the axis. Gimbal axes cross at (0, 0, P): inner axis X (cradle), outer axis Y (ring).
import { Manifold, CrossSection, boxM, cylA, union, diff } from './lib.mjs';

export const D = {
  plateT: 3.0, pivotZ: 170, gimbalLimitDeg: 8,
  prop: { r: 127, off: 59, t: 8 }, motor: { d: 27.9 },
  lever: 22, servoArm: 14, pushrod: 80,
  servo: { L: 22.8, W: 12.2, H: 22.5, shaft: 5.9, tabL: 32.6, tabT: 2.5, tabFace: 18.5, horn: 30, holes: 27.8 },
  knee: { r: 165 }, elbow: { r: 165, z: 275 }, stack: { r: 66.47, z: 330 }, foot: { r: 190, z: 10 },
  plates: [330, 400, 470], rod: { leg: 8, stack: 6 }, socket: { floor: 7, depth: 16 },
};
export const AZ = [45, 135, 225, 315];
const P = D.pivotZ, S = D.servo;
const M3 = 1.7, M3P = 1.25, M2P = 0.8;
const polar = (r, a, z = 0) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180), z];
const sub3 = (a, b) => a.map((v, i) => v - b[i]);
const len3 = (v) => Math.hypot(...v);
const unit = (v) => v.map((x) => x / len3(v));
const along = (p, u, d) => p.map((v, i) => v + u[i] * d);

/** Cylinder of radius r from point a to point b. */
export function strut(a, b, r) {
  const v = sub3(b, a), L = len3(v);
  const th = (Math.acos(v[2] / L) * 180) / Math.PI, ph = (Math.atan2(v[1], v[0]) * 180) / Math.PI;
  return Manifold.cylinder(L, r, r, 32).rotate([0, th, 0]).rotate([0, 0, ph]).translate(a);
}
/** A printed joint: one socket per direction, each 16 mm deep with a cross-hole for an M3 clamp screw. */
function node(c, dirs, d) {
  const adds = [Manifold.sphere(d / 2 + 4, 32).translate(c)], cuts = [];
  for (const { u, rod } of dirs) {
    const f = D.socket.floor, end = f + D.socket.depth;
    adds.push(strut(c, along(c, u, end), rod / 2 + 3.2));
    cuts.push(strut(along(c, u, f), along(c, u, end + 8), rod / 2 + 0.15));
    const side = unit([-u[1], u[0], 0].every((v) => Math.abs(v) < 1e-6) ? [1, 0, 0] : [-u[1], u[0], 0]);
    const m = along(c, u, f + 10);
    cuts.push(strut(along(m, side, -12), along(m, side, 12), M3P));
  }
  return diff(union(adds), cuts);
}

// ------------------------------------------------------------------ the node points of the frame
export const points = (a) => ({ knee: polar(D.knee.r, a, P), elbow: polar(D.elbow.r, a, D.elbow.z), stack: polar(D.stack.r, a, D.stack.z), foot: polar(D.foot.r, a, D.foot.z), hub: polar(67.9, a, P) });
/** Rods as [name, from, to, diameter]; the visible/cut part runs between the socket floors. */
export function rods(a) {
  const q = points(a), f = D.socket.floor;
  const cut = (p1, p2, f1 = f, f2 = f) => { const u = unit(sub3(p2, p1)); return [along(p1, u, f1), along(p2, u, -f2)]; };
  return [
    ['spoke', ...cut(q.hub, q.knee, 1, f), D.rod.leg], ['lower-leg', ...cut(q.knee, q.foot), D.rod.leg],
    ['upright', ...cut(q.knee, q.elbow), D.rod.leg], ['top-strut', ...cut(q.elbow, q.stack), D.rod.leg],
  ];
}
export const ROD_LIST = () => [
  ...rods(45).map(([name, a, b, d]) => ({ name, dia: d, length: Math.round(len3(sub3(b, a))), qty: 4 })),
  { name: 'stack-rod', dia: D.rod.stack, length: D.plates[2] - D.plates[0] + 16, qty: 4 },
];

// ------------------------------------------------------------------ gimbal parts
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * 20, b * 20]);
export function motorPlate() {
  let m = boxM(-25, 25, -25, 25, 0, 5);
  const cuts = [cylA('z', 6, -1, 6, 0, 0), ...CORNERS.map(([x, y]) => cylA('z', M3, -1, 6, x, y))];
  for (const [a, r] of [[0, 8], [180, 8], [90, 9.5], [270, 9.5]]) for (let d = -0.6; d <= 0.61; d += 0.3) { const [x, y] = polar(r + d, a); cuts.push(cylA('z', M3, -1, 6, x, y)); }
  return diff(m, cuts);
}
export const plateTop = () => motorPlate().translate([0, 0, P + 12]);
export const plateBottom = () => motorPlate().rotate([0, 0, 90]).translate([0, 0, P - 17]);
export function cradle() {
  const m = union([boxM(-25, 25, -25, 25, P - 12, P + 12), cylA('x', 3.2, -28.3, -24.9, 0, P), cylA('x', 3.2, 24.9, 28.3, 0, P)]);
  const cuts = [cylA('z', 15.5, P - 20, P + 20, 0, 0), boxM(-11, 11, -30, 30, P - 7, P + 7), ...CORNERS.map(([x, y]) => cylA('z', M3, P - 20, P + 20, x, y))];
  cuts.push(cylA('x', M3P, -29, -15, 0, P), cylA('x', M3P, 15, 29, 0, P));
  return diff(m, cuts);
}
/** Lever on top of the cradle (held by two of the long clamp screws). Ball joint at (-29, 0, P+22). */
export function cradleHorn() {
  const z = P + 17;
  const m = union([boxM(-24, -16, -25, 25, z, z + 3), boxM(-33, -23, -5, 5, z, z + 3), boxM(-33, -31, -4, 4, z, P + 26)]);
  return diff(m, [cylA('z', M3, z - 1, z + 4, -20, -20), cylA('z', M3, z - 1, z + 4, -20, 20), cylA('x', M2P, -34, -30, 0, P + D.lever)]);
}
/** Outer gimbal ring with its lever. Ball joint at (0, 33, P+22). */
export function ring() {
  const m = union([boxM(-34.5, 34.5, -36, 36, P - 12, P + 12), cylA('y', 3.2, -39.4, -35.9, 0, P), cylA('y', 3.2, 35.9, 39.4, 0, P), boxM(-4, -2, 30, 36, P + 11, P + 26)]);
  const cuts = [boxM(-28.5, 28.5, -30, 30, P - 20, P + 20)];
  for (const s of [-1, 1]) {
    cuts.push(cylA('x', 5.05, s * 28.4, s * 32.5, 0, P), cylA('x', 3.2, s * 32, s * 36, 0, P));    // 623ZZ seat from inside, bolt-head access
    cuts.push(cylA('y', M3P, s * 28, s * 41, 0, P));                                               // pivot bolt thread for the outer axis
  }
  cuts.push(cylA('x', M2P, -6, 0, 33, P + D.lever));
  return diff(m, cuts);
}
/** The fixed gimbal frame: bearings for the outer axis, both servo seats, four sockets for the spokes. One print. */
export function gimbalFrame() {
  let m = boxM(-48, 48, -49, 49, P - 10, P + 10).subtract(boxM(-40, 40, -39.5, 39.5, P - 20, P + 20));
  const cuts = [];
  for (const s of [-1, 1]) cuts.push(cylA('y', 5.05, s * 39.4, s * 43.5, 0, P), cylA('y', 3.2, s * 43, s * 50, 0, P));
  for (const a of AZ) { const h = polar(67.9, a, P); m = m.add(strut(polar(60, a, P), h, 7)); cuts.push(strut(polar(54, a, P), polar(80, a, P), D.rod.leg / 2 + 0.15)); }
  // servo A (outer axis): arm plane y = 33, body towards +y. Servo B (inner axis): arm plane x = -29, body towards -x.
  const wallA = diff(boxM(66, 103, 40.5, 44.5, P - 12, P + 15), [boxM(80 - S.shaft - 0.35, 80 + S.L - S.shaft + 0.35, 39, 46, P + 8 - S.W / 2 - 0.3, P + 8 + S.W / 2 + 0.3)]);
  const wallB = diff(boxM(-40.5, -36.5, 66, 103, P - 12, P + 15), [boxM(-42, -35, 80 - S.shaft - 0.35, 80 + S.L - S.shaft + 0.35, P + 8 - S.W / 2 - 0.3, P + 8 + S.W / 2 + 0.3)]);
  const c = 80 + S.L / 2 - S.shaft;
  for (const i of [-1, 1]) {
    cuts.push(cylA('y', M2P, 39, 46, c + (i * S.holes) / 2, P + 8), cylA('x', M2P, -42, -35, c + (i * S.holes) / 2, P + 8));
  }
  m = union([m, wallA, wallB, boxM(40, 72, 40.5, 49, P - 12, P - 8), boxM(-48, -36.5, 40, 72, P - 12, P - 8)]);
  return diff(m, cuts);
}

// ------------------------------------------------------------------ frame joints
export function kneeNode(a = 45) {
  const q = points(a);
  return node(q.knee, [{ u: unit(sub3(q.hub, q.knee)), rod: 8 }, { u: unit(sub3(q.foot, q.knee)), rod: 8 }, { u: [0, 0, 1], rod: 8 }], 8);
}
export function elbowNode(a = 45) {
  const q = points(a);
  return node(q.elbow, [{ u: [0, 0, -1], rod: 8 }, { u: unit(sub3(q.stack, q.elbow)), rod: 8 }], 8);
}
/** Joins a top strut and a stack rod under the bottom plate's corner. */
export function stackNode(a = 45) {
  const q = points(a), c = q.stack;
  const n = node(c, [{ u: unit(sub3(q.elbow, c)), rod: 8 }], 8);
  const boss = strut([c[0], c[1], c[2] - 9], [c[0], c[1], c[2]], 8);
  return diff(union([n, boss]), [strut([c[0], c[1], c[2] - 6], [c[0], c[1], c[2] + 20], D.rod.stack / 2 + 0.1), boxM(-80, 80, -80, 80, c[2], c[2] + 30)]);
}
export function footPad(a = 45) {
  const q = points(a), u = unit(sub3(q.knee, q.foot));
  const m = union([strut([q.foot[0], q.foot[1], 0], [q.foot[0], q.foot[1], 5], 13), strut(q.foot, along(q.foot, u, 22), 7.5), strut([q.foot[0], q.foot[1], 4], q.foot, 7.5)]);
  return diff(m, [strut(along(q.foot, u, D.socket.floor), along(q.foot, u, 30), 4.15)]);
}
export function collar() {
  return diff(cylA('z', 6.5, 0, 7), [cylA('z', 3.05, -1, 8), cylA('x', M3P, 0, 8, 0, 3.5)]);
}

// ------------------------------------------------------------------ stack plates (laser)
export function stackPlate(kind) {
  let p = CrossSection.square([110, 110], true).offset(-6, 'Square').offset(6, 'Round', 2, 48);
  const hole = (r, x, y) => { p = p.subtract(CrossSection.circle(r, 48).translate([x, y])); };
  const slot = (w, h, x, y) => { p = p.subtract(CrossSection.square([w, h], true).translate([x, y])); };
  for (const x of [-47, 47]) for (const y of [-47, 47]) hole(3.1, x, y);
  if (kind === 'base') { hole(18, 0, 0); for (const [x, y] of [[0, 34], [0, -34], [34, 0], [-34, 0]]) hole(9, x, y); }
  if (kind === 'battery') { for (const x of [-26, 26]) for (const y of [-24, 24]) slot(16, 4, x, y); slot(18, 14, 0, 40); slot(18, 14, 0, -40); }
  if (kind === 'brain') { for (const x of [-34, 34]) for (const y of [-16, 16]) slot(3.5, 11, x, y); slot(20, 20, 0, 0); }
  return p;
}
export const LASER = () => ['base', 'battery', 'brain'].map((k) => ({ id: 'plate-' + k, qty: 1, t: D.plateT, cs: stackPlate(k) }));
export const flatSolid = (p) => Manifold.extrude(p.cs, p.t);

// ------------------------------------------------------------------ bought parts as envelopes
const motor = (s) => union([cylA('z', D.motor.d / 2, P + s * 17, P + s * 47, 0, 0), cylA('z', 4, P + s * 46, P + s * 55, 0, 0)]);
const prop = (s) => union([cylA('z', 7, P + s * 55, P + s * 63, 0, 0), boxM(-D.prop.r, D.prop.r, -11, 11, P + s * D.prop.off - 2, P + s * D.prop.off + 2).rotate([0, 0, s > 0 ? 20 : 70])]);
const propDisc = (s) => cylA('z', D.prop.r, P + s * D.prop.off - D.prop.t / 2, P + s * D.prop.off + D.prop.t / 2, 0, 0);
function servoBody(face) {                         // along -x towards the arm plane at x = face
  const b = face + S.horn;
  return union([boxM(b - S.H, b, -S.shaft, S.L - S.shaft, -S.W / 2, S.W / 2), boxM(b - S.tabFace, b - S.tabFace + S.tabT, S.L / 2 - S.shaft - S.tabL / 2, S.L / 2 - S.shaft + S.tabL / 2, -S.W / 2, S.W / 2), cylA('x', 2.4, face + 2, b - S.H + 0.1, 0, 0)]);
}
const servoA = () => servoBody(33).rotate([0, 0, 90]).mirror([1, 0, 0]).translate([80, 0, P + 8]);
const servoB = () => servoBody(29).mirror([1, 0, 0]).translate([0, 80, P + 8]);
export const battery = () => boxM(-37, 37, -18, 18, D.plates[1] + D.plateT, D.plates[1] + D.plateT + 28);
const electronics = () => union([boxM(-28, 28, -15, 15, D.plates[2] + D.plateT, D.plates[2] + D.plateT + 8), boxM(-12, 13, 22, 38, D.plates[2] + D.plateT, D.plates[2] + D.plateT + 5)]);

// ------------------------------------------------------------------ kinematics
const rotX = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x, y * c - z * s, y * s + z * c]; };
const rotY = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, y, -x * s + z * c]; };
export const LINK = {
  ring: { ear: [0, 33, D.lever], shaft: [D.pushrod, 33, D.lever - D.servoArm], dir: 0 },        // dir: which coordinate the arm tip swings in
  cup: { ear: [-29, 0, D.lever], shaft: [-29, D.pushrod, D.lever - D.servoArm], dir: 1 },
};
/** Ball-joint positions (relative to the pivot) and servo angles for a gimbal pose (degrees). */
export function linkage(ax, ay) {
  const X = (ax * Math.PI) / 180, Y = (ay * Math.PI) / 180;
  const ears = { ring: rotY(LINK.ring.ear, Y), cup: rotY(rotX(LINK.cup.ear, X), Y) };
  const out = {};
  for (const k of ['ring', 'cup']) {
    const L = LINK[k];
    const tip = (t) => { const p = [...L.shaft]; p[L.dir] += D.servoArm * Math.sin(t); p[2] += D.servoArm * Math.cos(t); return p; };
    const err = (t) => len3(sub3(tip(t), ears[k])) - D.pushrod;
    let lo = -1.3, hi = 1.3;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (err(lo) * err(m) <= 0) hi = m; else lo = m; }
    out[k] = { ear: ears[k], tip: tip((lo + hi) / 2), servoDeg: (((lo + hi) / 2) * 180) / Math.PI, error: err((lo + hi) / 2) };
  }
  return out;
}
const up = (p) => [p[0], p[1], p[2] + P];

// ------------------------------------------------------------------ every part, with its colour, group and how it comes apart
const four = (fn) => union(AZ.map(fn));
const rodSet = (name) => four((a) => { const [, p1, p2, d] = rods(a).find((r) => r[0] === name); return strut(p1, p2, d / 2); });
export function PARTS() {
  const L = linkage(0, 0);
  const plate = (k, i) => Manifold.extrude(stackPlate(k), D.plateT).translate([0, 0, D.plates[i]]);
  const p = (id, name, color, group, explode, solid, desc, extra = {}) => ({ id, name, color, group, explode, solid, desc, ...extra });
  return [
    p('brain', 'Flight computer + IMU', 0x1f8a4c, 'fixed', [0, 0, 190], electronics(), 'ESP32 DevKit and MPU module on the top plate, IMU arrow to the front.'),
    p('plate-brain', 'Top plate', 0x7a4fd1, 'fixed', [0, 0, 150], plate('brain', 2), 'Laser cut. Carries the computer.'),
    p('battery', 'Battery', 0xf2b705, 'fixed', [0, 0, 120], battery(), '3S 1500 mAh on two straps.'),
    p('plate-battery', 'Battery plate', 0x2f9bd6, 'fixed', [0, 0, 90], plate('battery', 1), 'Laser cut. ESCs go under it.'),
    p('stack-rods', 'Stack rods (4)', 0x33363d, 'fixed', [0, 0, 60], four((a) => { const c = points(a).stack; return strut([c[0], c[1], c[2] - 6], [c[0], c[1], D.plates[2] + 10], 3); }), 'Ø6 carbon rod.'),
    p('plate-base', 'Base plate', 0xe0562b, 'fixed', [0, 0, 40], plate('base', 0), 'Laser cut. Sits on the four stack joints.'),
    p('stack-node', 'Stack joints (4)', 0x1aa39a, 'fixed', [0, 0, 15], four((a) => stackNode(a)), 'Printed. Strut meets stack rod.'),
    p('top-strut', 'Top struts (4)', 0x4a4e57, 'fixed', [60, 60, 30], rodSet('top-strut'), 'Ø8 carbon tube.'),
    p('elbow', 'Elbow joints (4)', 0x1aa39a, 'fixed', [90, 90, 20], four((a) => elbowNode(a)), 'Printed.'),
    p('upright', 'Uprights (4)', 0x4a4e57, 'fixed', [110, 110, 0], rodSet('upright'), 'Ø8 carbon tube, outside the upper prop.'),
    p('knee', 'Knee joints (4)', 0xe0562b, 'fixed', [120, 120, -10], four((a) => kneeNode(a)), 'Printed. Three rods meet: leg, upright, spoke.'),
    p('lower-leg', 'Landing legs (4)', 0x33363d, 'fixed', [150, 150, -40], rodSet('lower-leg'), 'Ø8 carbon tube.'),
    p('foot', 'Feet (4)', 0xd6336c, 'fixed', [170, 170, -70], four((a) => footPad(a)), 'Printed, TPU if possible.'),
    p('spoke', 'Gimbal spokes (4)', 0x6b7280, 'fixed', [60, 60, 0], rodSet('spoke'), 'Ø8 carbon tube between the two props.'),
    p('gimbal-frame', 'Gimbal frame + servo seats', 0x2b4cf2, 'fixed', [0, 0, -90], gimbalFrame(), 'One print. Two bearings and both servos. Never moves.'),
    p('servo', 'Servos (2)', 0x23262e, 'fixed', [0, 0, -45], union([servoA(), servoB()]), 'MG90S metal gear. They carry no thrust.'),
    p('ring', 'Outer gimbal ring', 0xf08c00, 'ring', [0, 0, -130], ring(), 'Printed. Turns on the frame about Y.'),
    p('cradle', 'Motor cradle', 0xe8c500, 'cup', [0, 0, -175], cradle(), 'Printed. Turns in the ring about X.'),
    p('motor-plates', 'Motor plates (2)', 0x37b24d, 'cup', [0, 0, -215], union([plateTop(), plateBottom()]), 'Printed. One motor bolts to each.'),
    p('cradle-horn', 'Cradle lever', 0xd6336c, 'cup', [-70, 0, -120], cradleHorn(), 'Printed. Takes the second pushrod.'),
    p('motor-top', 'Upper motor + prop (CCW)', 0x9aa3af, 'cup', [0, 0, 20], union([motor(1), prop(1)]), 'A2212 1000KV, 1045 CCW.'),
    p('motor-bottom', 'Lower motor + prop (CW)', 0x8d6e63, 'cup', [0, 0, -270], union([motor(-1), prop(-1)]), 'A2212 1000KV, 1045 CW.'),
    p('pushrod-ring', 'Pushrod, outer axis', 0xc92a2a, 'link', [90, 0, -60], strut(up(L.ring.ear), up(L.ring.tip), 1.2), 'M2 threaded rod with a ball link each end. Length 80 mm, adjustable.', { link: 'ring' }),
    p('pushrod-cup', 'Pushrod, inner axis', 0x862e9c, 'link', [0, 90, -60], strut(up(L.cup.ear), up(L.cup.tip), 1.2), 'M2 threaded rod with a ball link each end.', { link: 'cup' }),
  ];
}

export const PRINTED = [
  { id: 'gimbal-frame', qty: 1, build: gimbalFrame, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 40 %' },
  { id: 'gimbal-ring', qty: 1, build: ring, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 50 %' },
  { id: 'cradle', qty: 1, build: cradle, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 50 %' },
  { id: 'cradle-lever', qty: 1, build: cradleHorn, rot: [0, 0, 0], mat: 'PETG', infill: '100 %' },
  { id: 'motor-plate', qty: 2, build: motorPlate, rot: [0, 0, 0], mat: 'PETG', infill: '100 %' },
  { id: 'knee-joint', qty: 4, build: () => kneeNode(0), rot: [90, 0, 0], mat: 'PETG', infill: '4 walls, 40 %' },
  { id: 'elbow-joint', qty: 4, build: () => elbowNode(0), rot: [90, 0, 0], mat: 'PETG', infill: '4 walls, 40 %' },
  { id: 'stack-joint', qty: 4, build: () => stackNode(0), rot: [180, 0, 0], mat: 'PETG', infill: '4 walls, 40 %' },
  { id: 'foot', qty: 4, build: () => footPad(0), rot: [0, 0, 0], mat: 'TPU or PETG', infill: '3 walls, 30 %' },
  { id: 'plate-collar', qty: 8, build: collar, rot: [0, 0, 0], mat: 'PETG', infill: '100 %' },
];

/** Overlap between bodies that must not touch, at nine gimbal poses, with the full prop discs and the moved pushrods. */
export function checkFit(limit = D.gimbalLimitDeg) {
  const parts = PARTS();
  const move = (m, ax, ay) => m.translate([0, 0, -P]).rotate([ax, 0, 0]).rotate([0, ay, 0]).translate([0, 0, P]);
  const allowed = new Set(['motor-top/propU', 'motor-bottom/propL']);
  // bodies that are joined on purpose (sockets, seats, screws, ball joints)
  const joined = [/spoke\/(knee|gimbal-frame)/, /(lower-leg|upright)\/knee/, /(upright|top-strut)\/elbow/, /top-strut\/stack-node/, /lower-leg\/foot/, /stack-rods\/(stack-node|plate-)/,
    /plate-base\/stack-node/, /gimbal-frame\/servo/, /pushrod-ring\/(ring|servo)/, /pushrod-cup\/(cradle-horn|servo)/, /motor-(top|bottom)\/motor-plates/];
  const issues = [], servo = [];
  for (const ax of [-limit, 0, limit]) for (const ay of [-limit, 0, limit]) {
    const L = linkage(ax, ay);
    servo.push(L.ring.servoDeg, L.cup.servoDeg);
    if (Math.abs(L.ring.error) > 0.05 || Math.abs(L.cup.error) > 0.05) issues.push({ ax, ay, a: 'linkage', b: 'unreachable', mm3: 0 });
    const bodies = parts.map((q) => [q.id, q.group === 'fixed' ? q.solid : q.group === 'ring' ? move(q.solid, 0, ay) : q.group === 'cup' ? move(q.solid, ax, ay) : strut(up(L[q.link].ear), up(L[q.link].tip), 1.2)]);
    bodies.push(['propU', move(propDisc(1), ax, ay)], ['propL', move(propDisc(-1), ax, ay)]);
    const bb = bodies.map(([, m]) => m.boundingBox());
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const n1 = bodies[i][0], n2 = bodies[j][0], k = `${n1}/${n2}`, r = `${n2}/${n1}`;
      if (allowed.has(k) || allowed.has(r) || joined.some((x) => x.test(k) || x.test(r))) continue;
      if (/^(prop|motor-)/.test(n1) && /^(prop|motor-)/.test(n2)) continue;
      const A = bb[i], B = bb[j];
      if ([0, 1, 2].some((q) => A.max[q] < B.min[q] || B.max[q] < A.min[q])) continue;
      const v = bodies[i][1].intersect(bodies[j][1]).volume();
      if (v > 1) issues.push({ ax, ay, a: n1, b: n2, mm3: +v.toFixed(1) });
    }
  }
  return { issues, maxServoDeg: Math.max(...servo.map(Math.abs)) };
}
