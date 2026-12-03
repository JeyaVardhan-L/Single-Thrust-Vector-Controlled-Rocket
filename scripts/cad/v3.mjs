// V3: geared two-axis gimbal in a frame with as few joints as possible.
//  * frame = four one-piece legs + one gimbal deck + three plates, egg-crate slotted (no tubes, no printed knees)
//  * each gimbal axis turns on two 623ZZ bearings; the bearings carry the thrust
//  * each axis is driven by a coarse (module 1.5) spur gear sector: coarse teeth tolerate a centre distance that is a little wrong
//  * a contra-rotating motor pair, back to back, balanced about the pivot
// Millimetres, z up, ground at 0. Axes cross at (0, 0, P): inner axis X (motor cradle), outer axis Y (ring).
import { Manifold, CrossSection, boxM, cylA, union, diff, gearProfile } from './lib.mjs';

export const D = {
  t: 5.0, fit: 0.15, pivotZ: 170, gimbalLimitDeg: 8,
  prop: { r: 127, off: 64, t: 8 }, motor: { d: 27.9, len: 38 },          // room for a longer 2216-class motor later
  module: 1.5, backlash: 0.3,
  gearA: { sector: 40, pinion: 16, x: [27, 33] },                        // inner axis, driven from the ring
  gearB: { sector: 64, pinion: 16, y: [-43, -37] },                      // outer axis, driven from the frame
  servo: { L: 22.8, W: 12.2, H: 22.5, shaft: 5.9, tabL: 32.6, tabT: 2.5, tabFace: 18.5, horn: 30, holes: 27.8 },
  leg: { rOut: 150, w: 16, top: 450 }, plates: [310, 375, 440],
};
export const AZ = [45, 135, 225, 315];
const P = D.pivotZ, S = D.servo, M = D.module;
export const DECK_Z = P - 15;
const M3 = 1.7, M3P = 1.25, M2P = 0.8;
export const centre = (g) => (M * (g.sector + g.pinion)) / 2;
export const ratio = (g) => g.sector / g.pinion;
const polar = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];

/** Spur gear in the XY plane, axis Z, extruded 0..w, optionally only a window of angles (deg). */
function gear2d(teeth, w, window) {
  let g = Manifold.extrude(CrossSection.ofPolygons([gearProfile(teeth, M, D.backlash).pts]), w);
  if (window) {
    const R = (M * teeth) / 2 + 4, pts = [[0, 0]];
    for (let i = 0; i <= 24; i++) pts.push(polar(R, window[0] + ((window[1] - window[0]) * i) / 24));
    g = g.intersect(Manifold.extrude(CrossSection.ofPolygons([pts]), w + 2).translate([0, 0, -1]));
  }
  return g;
}
const toX = (m) => m.rotate([0, 90, 0]);                                  // axis Z -> axis X (angle 90 deg stays +y)
const toY = (m) => m.rotate([90, 0, 0]);                                  // axis Z -> axis -Y (angle 0 stays +x)

// ------------------------------------------------------------------ moving unit
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * 20, b * 20]);
export function motorPlate() {
  const cuts = [cylA('z', 6, -1, 6, 0, 0), ...CORNERS.map(([x, y]) => cylA('z', M3, -1, 6, x, y))];
  for (const [a, r] of [[0, 8], [180, 8], [90, 9.5], [270, 9.5]]) for (let d = -0.6; d <= 0.61; d += 0.3) { const [x, y] = polar(r + d, a); cuts.push(cylA('z', M3, -1, 6, x, y)); }
  return diff(boxM(-25, 25, -25, 25, 0, 5), cuts);
}
export const plateTop = () => motorPlate().translate([0, 0, P + 12]);
export const plateBottom = () => motorPlate().rotate([0, 0, 90]).translate([0, 0, P - 17]);
/** Motor cradle with the inner-axis gear sector built in. */
export function cradle() {
  const [x0, x1] = D.gearA.x;
  const sector = toX(gear2d(D.gearA.sector, x1 - x0, [90 - 26, 90 + 26])).translate([x0, 0, P]);
  const m = union([boxM(-25, 25, -25, 25, P - 12, P + 12), cylA('x', 3.2, -28.4, -24.9, 0, P),
    cylA('x', 5, 24.9, 36.4, 0, P), sector, boxM(24.9, x0 + 0.1, 0, 22, P - 8, P + 8)]);
  const cuts = [cylA('z', 15.5, P - 20, P + 20, 0, 0), boxM(-11, 11, -30, 30, P - 7, P + 7), ...CORNERS.map(([x, y]) => cylA('z', M3, P - 20, P + 20, x, y)),
    cylA('x', M3P, -29, -15, 0, P), cylA('x', M3P, 24, 37, 0, P), cylA('x', M2P, 20, 40, 20, P)];             // pivots; hole for the take-up elastic
  return diff(m, cuts);
}
/** Outer ring: carries the cradle and servo B (+x), and the outer-axis gear sector on its -y face. */
export function ring() {
  const [y0, y1] = D.gearB.y, cy = centre(D.gearA);
  let m = boxM(-34.5, 44.5, -36, 63, P - 12, P + 12).subtract(boxM(-28.5, 36.5, -30, 57, P - 20, P + 20));
  const sector = toY(gear2d(D.gearB.sector, y1 - y0, [-18, 18])).translate([0, y1, P]);
  m = union([m, cylA('y', 3.2, -45.4, -35.9, 0, P), cylA('y', 3.2, 62.9, 66.4, 0, P), sector, boxM(0, 40, y1 - 0.1, -35.9, P - 8, P + 8)]);
  const cuts = [cylA('x', 5.05, -32.5, -28.4, 0, P), cylA('x', 3.2, -36, -32, 0, P), cylA('x', 5.05, 36.4, 40.5, 0, P), cylA('x', 3.2, 40, 46, 0, P),
    cylA('y', M3P, -47, -30, 0, P), cylA('y', M3P, 56, 68, 0, P), cylA('y', M2P, -45, -34, 36, P),
    boxM(33, 46, cy - S.shaft - 0.35, cy + S.L - S.shaft + 0.35, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3)];
  const c = cy + S.L / 2 - S.shaft;
  for (const i of [-1, 1]) cuts.push(cylA('x', M2P, 36, 46, c + (i * S.holes) / 2, P));
  return diff(m, cuts);
}
/** Pinion for a gear stage: screws to the servo's double-arm horn, which sits in a slot on one face. */
export function pinion() {
  const g = gear2d(D.gearA.pinion, 6);
  return diff(g, [cylA('z', 2.6, -1, 7, 0, 0), boxM(-9.5, 9.5, -2.7, 2.7, 3.7, 7), cylA('z', M2P, -1, 7, -7, 0), cylA('z', M2P, -1, 7, 7, 0)]);
}
// pinions placed with a tooth gap facing the sector tooth (half a pitch turned); horn slot towards the servo
export const pinionA = () => toX(pinion().rotate([0, 0, 360 / D.gearA.pinion / 2])).translate([D.gearA.x[0], centre(D.gearA), P]);
export const pinionB = () => pinion().rotate([0, 0, 360 / D.gearB.pinion / 2]).rotate([90, 0, 0]).translate([centre(D.gearB), D.gearB.y[1], P]);

// ------------------------------------------------------------------ fixed frame
/** Gimbal frame: two bearings for the outer axis and the seat of servo A. Bolts on top of the deck. One print. */
export function gimbalFrame() {
  const cx = centre(D.gearB);
  let m = boxM(-48, 84, -54.5, 74.5, P - 10, P + 10).subtract(boxM(-40, 76, -45.5, 66.5, P - 20, P + 20));
  const cuts = [cylA('y', 5.05, -49.5, -45.4, 0, P), cylA('y', 3.2, -60, -49, 0, P), cylA('y', 5.05, 66.4, 70.5, 0, P), cylA('y', 3.2, 70, 80, 0, P),
    boxM(cx - S.shaft - 0.35, cx + S.L - S.shaft + 0.35, -58, -42, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3)];
  const c = cx + S.L / 2 - S.shaft;
  for (const i of [-1, 1]) cuts.push(cylA('y', M2P, -56, -44, c + (i * S.holes) / 2, P));
  for (const [x, y] of FRAME_BOLTS) cuts.push(cylA('z', M3, P - 20, P + 20, x, y));
  return diff(m, cuts);
}
export const FRAME_BOLTS = [[-44, -50], [-44, 70.5], [80, -50], [80, 70.5]];

// laser parts --------------------------------------------------------
const rect = (x0, x1, y0, y1) => CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
const round = (cs, r) => cs.offset(r, 'Round', 2, 48).offset(-r, 'Round', 2, 48);
const slotW = () => D.t + D.fit;
export function legProfile() {
  const L = D.leg, ro = L.rOut, w = L.w, top = L.top;
  let s = round(CrossSection.ofPolygons([[[52, top], [52, 296], [ro, 272], [ro, 132], [ro + 26, 0], [ro + 26 + 18, 0], [ro + w, 132], [ro + w, 290], [68, 324], [68, top]]], 'NonZero'), 4);
  s = s.subtract(rect(ro - 1, ro + 8, DECK_Z, DECK_Z + slotW()));
  for (const z of D.plates) s = s.subtract(rect(50, 60, z, z + slotW()));
  return s;
}
export function deck() {
  let d = rect(-60, 96, -66, 86);
  for (const a of AZ) d = d.add(rect(60, 172, -13, 13).rotate(a));
  d = round(d, 8).subtract(round(rect(-40, 76, -45.5, 66.5), 3));
  for (const a of AZ) d = d.subtract(rect(ro8(), 180, -slotW() / 2, slotW() / 2).rotate(a)).subtract(rect(112, 140, -3.5, 3.5).rotate(a));
  for (const [x, y] of FRAME_BOLTS) d = d.subtract(CrossSection.circle(M3, 32).translate([x, y]));
  return d;
}
const ro8 = () => D.leg.rOut + 8;
export function stackPlate(kind) {
  let p = round(CrossSection.square([110, 110], true), 0).rotate(0);
  for (const a of AZ) p = p.subtract(rect(60, 85, -slotW() / 2, slotW() / 2).rotate(a));
  const hole = (r, x, y) => { p = p.subtract(CrossSection.circle(r, 48).translate([x, y])); };
  const slot = (w, h, x, y) => { p = p.subtract(CrossSection.square([w, h], true).translate([x, y])); };
  if (kind === 'base') { hole(18, 0, 0); for (const [x, y] of [[0, 36], [0, -36], [36, 0], [-36, 0]]) hole(9, x, y); }
  if (kind === 'battery') { for (const x of [-26, 26]) for (const y of [-24, 24]) slot(14, 4, x, y); slot(18, 12, 0, 40); slot(18, 12, 0, -40); }
  if (kind === 'brain') { for (const x of [-34, 34]) for (const y of [-14, 14]) slot(3.5, 11, x, y); slot(20, 20, 0, 0); }
  return p;
}
export const LASER = () => [
  { id: 'leg', qty: 4, t: D.t, cs: legProfile() },
  { id: 'gimbal-deck', qty: 1, t: D.t, cs: deck() },
  ...['base', 'battery', 'brain'].map((k) => ({ id: 'plate-' + k, qty: 1, t: D.t, cs: stackPlate(k) })),
];
export const flatSolid = (p) => Manifold.extrude(p.cs, p.t);
export const legAt = (a) => Manifold.extrude(legProfile(), D.t).translate([0, 0, -D.t / 2]).rotate([90, 0, 0]).rotate([0, 0, a]);

// ------------------------------------------------------------------ bought parts as envelopes
const motor = (s) => union([cylA('z', D.motor.d / 2, P + s * 17, P + s * (17 + D.motor.len), 0, 0), cylA('z', 4, P + s * (16 + D.motor.len), P + s * (D.prop.off + 17), 0, 0)]);
const blade = (s) => union([cylA('z', 7, P + s * (D.prop.off - 4), P + s * (D.prop.off + 4), 0, 0), boxM(-D.prop.r, D.prop.r, -11, 11, P + s * D.prop.off - 2, P + s * D.prop.off + 2).rotate([0, 0, s > 0 ? 20 : 70])]);
const disc = (s) => cylA('z', D.prop.r, P + s * D.prop.off - D.prop.t / 2, P + s * D.prop.off + D.prop.t / 2, 0, 0);
/** MG90S with its shaft along -x: horn face at x = 0, case from x = 30 - 22.5 to 30. */
const servoBody = () => union([boxM(S.horn - S.H, S.horn, -S.shaft, S.L - S.shaft, -S.W / 2, S.W / 2),
  boxM(S.horn - S.tabFace, S.horn - S.tabFace + S.tabT, S.L / 2 - S.shaft - S.tabL / 2, S.L / 2 - S.shaft + S.tabL / 2, -S.W / 2, S.W / 2),
  cylA('x', 2.4, 0.2, S.horn - S.H + 0.1, 0, 0)]);
export const servoB = () => servoBody().translate([D.gearA.x[1], centre(D.gearA), P]);                        // on the ring, inner axis
export const servoA = () => servoBody().rotate([0, 0, -90]).mirror([1, 0, 0]).translate([centre(D.gearB), D.gearB.y[0], P]);   // on the frame, outer axis
export const battery = () => boxM(-37, 37, -18, 18, D.plates[1] + D.t, D.plates[1] + D.t + 28);
const electronics = () => union([boxM(-28, 28, -15, 15, D.plates[2] + D.t, D.plates[2] + D.t + 8), boxM(-12, 13, 22, 38, D.plates[2] + D.t, D.plates[2] + D.t + 5)]);
export function footBoot(a = 45) {
  const r = D.leg.rOut + 26 + 9;
  const m = boxM(r - 15, r + 13, -8, 8, 0, 16);
  return diff(m, [Manifold.extrude(legProfile(), D.t + 0.2).translate([0, 0, -(D.t + 0.2) / 2]).rotate([90, 0, 0]).translate([0, 0, 3])]).rotate([0, 0, a]);
}

// ------------------------------------------------------------------ parts for the viewer: colour, group, explode, gear spin
const four = (fn) => union(AZ.map(fn));
export function PARTS() {
  const plate = (k, i) => Manifold.extrude(stackPlate(k), D.t).translate([0, 0, D.plates[i]]);
  const p = (id, name, color, group, explode, solid, desc, extra = {}) => ({ id, name, color, group, explode, solid, desc, ...extra });
  return [
    p('brain', 'Flight computer + IMU', 0x1f8a4c, 'fixed', [0, 0, 190], electronics(), 'ESP32 DevKit and MPU module, IMU arrow to the front.'),
    p('plate-brain', 'Top plate', 0x7a4fd1, 'fixed', [0, 0, 155], plate('brain', 2), 'Laser cut.'),
    p('battery', 'Battery', 0xf2b705, 'fixed', [0, 0, 125], battery(), '3S 1500 to 2200 mAh on two straps.'),
    p('plate-battery', 'Battery plate', 0x2f9bd6, 'fixed', [0, 0, 95], plate('battery', 1), 'Laser cut. ESCs underneath.'),
    p('plate-base', 'Base plate', 0xe0562b, 'fixed', [0, 0, 60], plate('base', 0), 'Laser cut.'),
    p('legs', 'Legs (4, one piece each)', 0x2f3542, 'fixed', [120, 120, 0], four(legAt), 'Laser cut. Foot, leg and stack post in one piece: no joint to loosen.'),
    p('feet', 'Foot boots (4)', 0xd6336c, 'fixed', [150, 150, -60], four((a) => footBoot(a)), 'Printed, TPU if possible.'),
    p('deck', 'Gimbal deck', 0x6b7280, 'fixed', [0, 0, -90], Manifold.extrude(deck(), D.t).translate([0, 0, DECK_Z]), 'Laser cut. Slots into the legs; the gimbal frame bolts on top.'),
    p('gimbal-frame', 'Gimbal frame + outer servo seat', 0x2b4cf2, 'fixed', [0, 0, -40], gimbalFrame(), 'Printed. Two bearings and servo A.'),
    p('servo-a', 'Servo A (outer axis)', 0x23262e, 'fixed', [0, -110, -40], servoA(), 'MG90S metal gear, on the frame.'),
    p('pinion-b', 'Outer pinion, 16 teeth', 0xc92a2a, 'fixed', [0, -70, -40], pinionB(), 'Printed. Drives the 64-tooth sector: 4 : 1.', { spin: { at: [centre(D.gearB), 0, P], axis: 'y', ratio: -ratio(D.gearB), of: 'ay' } }),
    p('ring', 'Outer ring + outer gear sector', 0xf08c00, 'ring', [0, 0, 20], ring(), 'Printed. Turns about Y; carries servo B.'),
    p('servo-b', 'Servo B (inner axis)', 0x40444f, 'ring', [110, 0, 20], servoB(), 'MG90S metal gear, on the ring.'),
    p('pinion-a', 'Inner pinion, 16 teeth', 0x862e9c, 'ring', [60, 0, 20], pinionA(), 'Printed. Drives the 40-tooth sector: 2.5 : 1.', { spin: { at: [0, centre(D.gearA), P], axis: 'x', ratio: -ratio(D.gearA), of: 'ax' } }),
    p('cradle', 'Motor cradle + inner gear sector', 0xe8c500, 'cup', [0, 0, -140], cradle(), 'Printed. Turns about X inside the ring.'),
    p('motor-plates', 'Motor plates (2)', 0x37b24d, 'cup', [0, 0, -180], union([plateTop(), plateBottom()]), 'Printed. One motor bolts to each.'),
    p('motor-top', 'Upper motor + prop (CCW)', 0x9aa3af, 'cup', [0, 0, 60], union([motor(1), blade(1)]), '1000KV class, 1045 CCW.'),
    p('motor-bottom', 'Lower motor + prop (CW)', 0x8d6e63, 'cup', [0, 0, -240], union([motor(-1), blade(-1)]), '1000KV class, 1045 CW.'),
  ];
}

export const PRINTED = [
  { id: 'gimbal-frame', qty: 1, build: gimbalFrame, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 40 %' },
  { id: 'gimbal-ring', qty: 1, build: ring, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 50 %' },
  { id: 'cradle', qty: 1, build: cradle, rot: [0, 0, 0], mat: 'PETG', infill: '5 walls, 50 %' },
  { id: 'pinion', qty: 2, build: pinion, rot: [0, 0, 0], mat: 'PETG or nylon', infill: '100 %' },
  { id: 'motor-plate', qty: 2, build: motorPlate, rot: [0, 0, 0], mat: 'PETG', infill: '100 %' },
  { id: 'foot-boot', qty: 4, build: () => footBoot(0), rot: [0, 0, 0], mat: 'TPU or PETG', infill: '3 walls, 30 %' },
];

/** Overlaps at gimbal poses, with both prop discs and the pinions turned as the gears turn them. */
export function checkFit(limit = D.gimbalLimitDeg, step = limit) {
  const parts = PARTS(), issues = [], mesh = [];
  const tilt = (m, ax, ay) => m.translate([0, 0, -P]).rotate([ax, 0, 0]).rotate([0, ay, 0]).translate([0, 0, P]);
  const turn = (q, ax, ay) => {
    const s = q.spin; if (!s) return q.solid;
    const a = s.ratio * (s.of === 'ax' ? ax : ay), r = [0, 0, 0]; r['xyz'.indexOf(s.axis)] = a;
    return q.solid.translate(s.at.map((v) => -v)).rotate(r).translate(s.at);
  };
  const joined = [/legs\/(deck|plate-|feet)/, /motor-(top|bottom)\/motor-plates/, /servo-a\/(gimbal-frame|pinion-b)/, /servo-b\/(ring|pinion-a)/, /deck\/gimbal-frame/];
  for (let ax = -limit; ax <= limit; ax += step) for (let ay = -limit; ay <= limit; ay += step) {
    const bodies = parts.map((q) => {
      const m = turn(q, ax, ay);
      return [q.id, q.group === 'fixed' ? m : q.group === 'ring' ? tilt(m, 0, ay) : tilt(m, ax, ay)];
    });
    bodies.push(['disc-top', tilt(disc(1), ax, ay)], ['disc-bottom', tilt(disc(-1), ax, ay)]);
    const bb = bodies.map(([, m]) => m.boundingBox());
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const n1 = bodies[i][0], n2 = bodies[j][0], k = `${n1}/${n2}`, r = `${n2}/${n1}`;
      if (joined.some((x) => x.test(k) || x.test(r))) continue;
      if (/^(motor-top|motor-bottom|disc)/.test(n1) && /^(motor-top|motor-bottom|disc)/.test(n2)) continue;
      const A = bb[i], B = bb[j];
      if ([0, 1, 2].some((q) => A.max[q] < B.min[q] || B.max[q] < A.min[q])) continue;
      const v = bodies[i][1].intersect(bodies[j][1]).volume();
      const gears = /(pinion-b\/ring|ring\/pinion-b|pinion-a\/cradle|cradle\/pinion-a)/.test(k);
      if (gears) mesh.push(+v.toFixed(2));
      if (v > (gears ? 6 : 1)) issues.push({ ax, ay, a: n1, b: n2, mm3: +v.toFixed(1) });
    }
  }
  return { issues, worstMesh: Math.max(0, ...mesh) };
}
