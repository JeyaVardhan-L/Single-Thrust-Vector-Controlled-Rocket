// Version 3: a rocket-shaped, coaxial two-motor thrust-vector vehicle with a direct-drive two-axis gimbal.
// One source for the printed parts, the laser-cut parts and the fit check. Millimetres, z up, ground at 0, origin on the axis.
// Two A2212 motors sit back to back in one cradle (separate motor plates, so every screw is reachable). Their props turn opposite ways,
// so torque and gyroscopic forces cancel. The gimbal axes cross at (0, 0, D.pivotZ), midway between the props.
import { Manifold, CrossSection, boxM, cylA, union, diff } from './lib.mjs';

export const D = {
  finT: 3.0, deckT: 5.0, fit: 0.1,                        // fins and formers: 3 mm birch plywood (or acrylic); gimbal deck: 5 mm. MEASURE.
  pivotZ: 150, gimbalLimitDeg: 8,
  motor: { d: 27.9, len: 30 },
  prop: { r: 127, off: 59, t: 8 },                        // 1045 CW + CCW, mid-planes 59 mm above and below the pivot
  cradle: { half: 25, h: 12, plate: 5 },
  servo: { L: 40.7, W: 19.9, H: 36.5, shaft: 10, tabL: 54.5, tabT: 2.5, tabFace: 29.5, horn: 45, holes: 49.5, across: 10 },   // MG996R class
  bearing: { od: 10.1, w: 4 },                            // 623ZZ
  body: { r: 65, formers: [265, 350, 452] },
  fin: { deckSlotR: 148, deckSlotMid: 155 },
  nose: { h: 150, wall: 0.8 },
};
export const AZ = [45, 135, 225, 315];
const P = D.pivotZ, S = D.servo, C = D.cradle;
export const DECK_Z = P - 18, DECK_TOP = DECK_Z + D.deckT;
const M3 = 1.7, M3P = 1.25;
const polar = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];

// ------------------------------------------------------------------ 2D laser parts
const rect = (x0, x1, y0, y1) => CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
const circ = (r, x = 0, y = 0) => CrossSection.circle(r, 96).translate([x, y]);
const shape = (pts) => CrossSection.ofPolygons([pts], 'NonZero');
const rounded = (cs, r) => cs.offset(r, 'Round', 2, 48).offset(-r, 'Round', 2, 48);   // rounds inside corners: no crack starters

/** Fin and landing leg in one piece, in the (radius, height) plane. */
export function finProfile() {
  const outline = shape([[55, 455], [55, 262], [148, 250], [148, 40], [160, 0], [190, 0], [168, 130], [168, 264], [76, 428], [76, 455]]);
  const window = shape([[69, 276], [138, 268], [69, 388]]);
  let f = rounded(outline.subtract(window), 4);
  f = f.subtract(rect(D.fin.deckSlotR - 1, D.fin.deckSlotMid, DECK_Z, DECK_TOP + D.fit));      // egg-crate joint with the deck
  for (const z of D.body.formers) f = f.subtract(rect(54, 60, z, z + D.finT + D.fit));          // egg-crate joints with the formers
  f = f.subtract(circ(M3, 158, DECK_TOP + 12)).subtract(circ(M3, 158, DECK_Z - 12));           // zip-tie / lacing holes at the deck joint
  return f;
}
/** Gimbal deck: frame round the gimbal with four spokes to the fins. */
export function deck() {
  let d = rect(-62, 92, -76, 76);
  for (const a of AZ) d = d.add(rect(70, 162, -14, 14).rotate(a));
  d = rounded(d, 8).subtract(rect(-44, 80, -45, 45).offset(-6, 'Square').offset(6, 'Round', 2, 48));
  for (const a of AZ) d = d.subtract(rect(D.fin.deckSlotMid, 170, -(D.finT + D.fit) / 2, (D.finT + D.fit) / 2).rotate(a)).subtract(rect(105, 135, -4, 4).rotate(a));
  for (const x of [-46, 26]) for (const y of [58, 68]) d = d.subtract(circ(M3, x, y));     // servo-1 bracket (+y)
  for (const x of [-9, 9]) for (const y of [-58, -66]) d = d.subtract(circ(M3, x, y));         // bearing post (-y)
  return d;
}
/** Round body former with fin slots. kind: 'lower' | 'tray' | 'top'. */
export function former(kind) {
  let f = circ(D.body.r);
  for (const a of AZ) f = f.subtract(rect(60, D.body.r + 2, -(D.finT + D.fit) / 2, (D.finT + D.fit) / 2).rotate(a));
  if (kind === 'tray') {
    for (const x of [-30, 30]) for (const y of [-22, 22]) f = f.subtract(rect(x - 8, x + 8, y - 2, y + 2));     // battery straps
    f = f.subtract(rect(-9, 9, 27, 45)).subtract(rect(-9, 9, -45, -27));
  } else {
    f = f.subtract(circ(24));
    for (const a of [0, 90, 180, 270]) f = f.subtract(circ(11, ...polar(42, a)));
  }
  if (kind === 'top') for (const a of [0, 90, 180, 270]) f = f.subtract(circ(M3, ...polar(58, a)));
  return f;
}
const SKIN_Z = [D.body.formers[0] + D.finT, D.body.formers[2] + D.finT];
const PANEL_W = +((2 * Math.PI * (D.body.r + 0.3)) / 4 - D.finT - 0.4).toFixed(1);
export const LASER = () => [
  { id: 'fin-leg', qty: 4, t: D.finT, cs: finProfile() },
  { id: 'gimbal-deck', qty: 1, t: D.deckT, cs: deck() },
  { id: 'former-lower', qty: 1, t: D.finT, cs: former('lower') },
  { id: 'former-battery', qty: 1, t: D.finT, cs: former('tray') },
  { id: 'former-top', qty: 1, t: D.finT, cs: former('top') },
  { id: 'skin-panel', qty: 4, t: 0.3, cs: rect(0, PANEL_W, 0, SKIN_Z[1] - SKIN_Z[0]) },       // thin card or PET, wraps between two fins
];
/** The body skin as fitted: a thin tube slit where the fins pass through. */
export function skin() {
  let m = diff(cylA('z', D.body.r + 0.5, SKIN_Z[0], SKIN_Z[1]), [cylA('z', D.body.r + 0.2, SKIN_Z[0] - 1, SKIN_Z[1] + 1)]);
  for (const a of AZ) m = m.subtract(boxM(50, 80, -(D.finT / 2 + 0.2), D.finT / 2 + 0.2, SKIN_Z[0] - 1, SKIN_Z[1] + 1).rotate([0, 0, a]));
  return m;
}
export const flatSolid = (p) => Manifold.extrude(p.cs, p.t);
export const finAt = (a) => Manifold.extrude(finProfile(), D.finT).translate([0, 0, -D.finT / 2]).rotate([90, 0, 0]).rotate([0, 0, a]);

// ------------------------------------------------------------------ printed parts (vehicle frame, neutral gimbal)
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * 20, b * 20]);
/** Motor plate (2x, identical): motor back bolts to one face; four long screws clamp both plates to the cradle. */
export function motorPlate() {
  let m = boxM(-C.half, C.half, -C.half, C.half, 0, C.plate);
  const cuts = [cylA('z', 6, -1, C.plate + 1, 0, 0), ...CORNERS.map(([x, y]) => cylA('z', M3, -1, C.plate + 1, x, y))];
  for (const [a, r] of [[0, 8], [180, 8], [90, 9.5], [270, 9.5]]) for (let d = -0.6; d <= 0.61; d += 0.3) cuts.push(cylA('z', M3, -1, C.plate + 1, ...polar(r + d, a)));
  return diff(m, cuts);
}
export const plateTop = () => motorPlate().translate([0, 0, P + C.h]);
export const plateBottom = () => motorPlate().rotate([0, 0, 90]).translate([0, 0, P - C.h - C.plate]);
/** Cradle: square collar between the motor plates. +x takes the servo-2 horn, -x the pivot bolt. Open sides for wires and screws. */
export function cradle() {
  let m = union([boxM(-C.half, C.half, -C.half, C.half, P - C.h, P + C.h), cylA('x', 3.2, -28.4, -24.9, 0, P)]);
  const cuts = [cylA('z', 15.5, P - 20, P + 20, 0, 0), boxM(-11, 11, -30, 30, P - 7, P + 7), ...CORNERS.map(([x, y]) => cylA('z', M3, P - 20, P + 20, x, y))];
  cuts.push(cylA('x', M3P, -29, -17, 0, P), cylA('x', 5, 22, 26, 0, P));
  for (const y of [-13, -10, 10, 13]) cuts.push(cylA('x', M3P, 16, 26, y, P));      // horn screws (use the horn's own holes as the guide)
  return diff(m, cuts);
}
const servoHoles = (cx) => [-1, 1].flatMap((i) => [-1, 1].map((j) => [cx + (i * S.holes) / 2, (j * S.across) / 2]));
/** Gimbal ring: carries the cradle on axis X (servo 2), turns on the deck on axis Y (servo 1). */
export function ring() {
  let m = boxM(-35, 40.5, -40, 40, P - 14, P + 14);
  const cuts = [boxM(-28.5, 34, -30, 30, P - 20, P + 20)];
  cuts.push(boxM(30, 42, -S.shaft - 0.4, S.L - S.shaft + 0.4, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3));
  for (const [y, z] of servoHoles(S.L / 2 - S.shaft)) cuts.push(cylA('x', M3P, 30, 42, y, P + z));
  cuts.push(cylA('x', D.bearing.od / 2, -28.5 - D.bearing.w, -28.4, 0, P), cylA('x', 3.2, -36, -28, 0, P));
  cuts.push(cylA('y', M3P, -41, -31, 0, P), cylA('y', 5, 38, 41, 0, P));
  for (const x of [-13, -10, 10, 13]) cuts.push(cylA('y', M3P, 31, 41, x, P));
  return union([diff(m, cuts), diff(cylA('y', 3.2, -43.4, -39.9, 0, P), [cylA('y', M3P, -44, -39, 0, P)])]);
}
/** Servo-1 bracket: stands on the deck at +y. */
export function servoBracket() {
  const y0 = 51, y1 = 55.5, cx = -(S.L / 2 - S.shaft);
  let m = union([boxM(-42, 22, y0, y1, DECK_TOP, P + 15), boxM(-52, 32, 52, 74, DECK_TOP, DECK_TOP + 3)]);
  const cuts = [boxM(-(S.L - S.shaft) - 0.4, S.shaft + 0.4, y0 - 1, 90, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3)];
  for (const [x, z] of servoHoles(cx)) cuts.push(cylA('y', M3P, y0 - 1, y1 + 1, x, P + z));
  for (const x of [-46, 26]) for (const y of [58, 68]) cuts.push(cylA('z', M3, DECK_TOP - 1, DECK_TOP + 6, x, y));
  return diff(m, cuts);
}
/** Bearing post: second support of axis Y, at -y. */
export function bearingPost() {
  const yi = -43.5;
  let m = union([boxM(-13, 13, -53, yi, DECK_TOP, P + 10), boxM(-16, 16, -72, -52, DECK_TOP, DECK_TOP + 3)]);
  const cuts = [cylA('y', D.bearing.od / 2, yi - D.bearing.w, yi + 0.1, 0, P), cylA('y', 3.6, -60, yi - 3, 0, P)];
  for (const x of [-9, 9]) for (const y of [-58, -66]) cuts.push(cylA('z', M3, DECK_TOP - 1, DECK_TOP + 6, x, y));
  return diff(m, cuts);
}
/** Tangent-ogive nose cone, thin shell, with four screw lugs that sit on the top former. */
export function noseCone() {
  const R = D.body.r + 1, H = D.nose.h, w = D.nose.wall, n = 48;
  const curve = (r, h) => { const rho = (r * r + h * h) / (2 * r); return Array.from({ length: n + 1 }, (_, i) => { const z = (i / n) * h; return [Math.max(0, Math.sqrt(rho * rho - z * z) + r - rho), z]; }); };
  const shell = Manifold.revolve(CrossSection.ofPolygons([[[0, 0], ...curve(R, H)]]), 120)
    .subtract(Manifold.revolve(CrossSection.ofPolygons([[[0, -1], [R - w, -1], ...curve(R - w, H - 2 * w)]]), 120));
  let m = shell;
  for (const a of [0, 90, 180, 270]) {
    const lug = boxM(52, R - 0.5, -6, 6, 0, 5).subtract(cylA('z', M3P, -1, 7, 58, 0)).rotate([0, 0, a]);
    m = m.add(lug);
  }
  return m;
}
export const noseAt = () => noseCone().translate([0, 0, D.body.formers[2] + D.finT]);

export const PRINTED = [
  { id: 'motor-plate', qty: 2, build: motorPlate, rot: [0, 0, 0], mat: 'PETG', infill: '100 %' },
  { id: 'cradle', qty: 1, build: cradle, rot: [0, 0, 0], mat: 'PETG', infill: '60 %, 5 walls' },
  { id: 'gimbal-ring', qty: 1, build: ring, rot: [0, 0, 0], mat: 'PETG', infill: '60 %, 5 walls' },
  { id: 'servo-bracket', qty: 1, build: servoBracket, rot: [-90, 0, 0], mat: 'PETG', infill: '50 %, 5 walls' },
  { id: 'bearing-post', qty: 1, build: bearingPost, rot: [90, 0, 0], mat: 'PETG', infill: '50 %, 5 walls' },
  { id: 'nose-cone', qty: 1, build: noseCone, rot: [0, 0, 0], mat: 'PLA', infill: 'vase-like, 3 walls, 0 % infill' },
];

// ------------------------------------------------------------------ bought parts as envelopes
const motorEnv = (s) => union([cylA('z', D.motor.d / 2, P + s * 17, P + s * 47, 0, 0), cylA('z', 4, P + s * 46, P + s * 55, 0, 0)]);
const propEnv = (s) => cylA('z', D.prop.r, P + s * D.prop.off - D.prop.t / 2, P + s * D.prop.off + D.prop.t / 2, 0, 0);
function servoX(face) {
  const b = face + S.horn;
  const body = boxM(b - S.H, b, -S.shaft, S.L - S.shaft, -S.W / 2, S.W / 2);
  const tab = boxM(b - S.tabFace, b - S.tabFace + S.tabT, S.L / 2 - S.shaft - S.tabL / 2, S.L / 2 - S.shaft + S.tabL / 2, -S.W / 2, S.W / 2);
  return union([body, tab, cylA('x', 4.8, face, b - S.H + 0.1, 0, 0)]);
}
export const battery = () => boxM(-37, 37, -18, 18, D.body.formers[1] + D.finT, D.body.formers[1] + D.finT + 28);   // 3S 1500 to 1800

export function assembly(ax = 0, ay = 0) {
  const tilt = (m, x, y) => m.translate([0, 0, -P]).rotate([x, 0, 0]).rotate([0, y, 0]).translate([0, 0, P]);
  const cup = { cradle: cradle(), plateT: plateTop(), plateB: plateBottom(), motorT: motorEnv(1), motorB: motorEnv(-1), propT: propEnv(1), propB: propEnv(-1) };
  const rg = { ring: ring(), servo2: servoX(25).translate([0, 0, P]) };
  const fixed = { deck: flatSolid(LASER()[1]).translate([0, 0, DECK_Z]), bracket: servoBracket(), post: bearingPost(), servo1: servoX(40).rotate([0, 0, 90]).translate([0, 0, P]), battery: battery(), nose: noseAt() };
  ['lower', 'tray', 'top'].forEach((k, i) => { fixed['former-' + k] = Manifold.extrude(former(k), D.finT).translate([0, 0, D.body.formers[i]]); });
  AZ.forEach((a, i) => { fixed['fin' + i] = finAt(a); });
  fixed.skin = skin();
  const out = { fixed, ring: {}, cup: {} };
  for (const [k, m] of Object.entries(rg)) out.ring[k] = tilt(m, 0, ay);
  for (const [k, m] of Object.entries(cup)) out.cup[k] = tilt(m, ax, ay);
  return out;
}
export function checkFit(limit = D.gimbalLimitDeg) {
  const issues = [];
  for (const ax of [-limit, 0, limit]) for (const ay of [-limit, 0, limit]) {
    const a = assembly(ax, ay);
    const all = [...Object.entries(a.fixed), ...Object.entries(a.ring), ...Object.entries(a.cup)];
    const bb = all.map(([, m]) => m.boundingBox());
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [n1, n2] = [all[i][0], all[j][0]];
      if (/^(motor|prop)/.test(n1) && /^(motor|prop)/.test(n2)) continue;
      const A = bb[i], B = bb[j];
      if ([0, 1, 2].some((k) => A.max[k] < B.min[k] || B.max[k] < A.min[k])) continue;
      const v = all[i][1].intersect(all[j][1]).volume();
      if (v > 0.5) issues.push({ ax, ay, a: n1, b: n2, mm3: +v.toFixed(1) });
    }
  }
  return { issues };
}
