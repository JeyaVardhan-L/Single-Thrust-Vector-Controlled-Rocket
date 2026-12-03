// TVC-1: single-motor thrust-vectoring rocket. One source for the 3D-printed parts, the laser-cut acrylic parts and the fit check.
// Frame: millimetres, z up, ground at z = 0, origin on the vehicle axis. Gimbal axes cross at (0, 0, D.pivotZ).
// Axis X (motor cup inside the ring) is driven by servo 2; axis Y (ring on the deck) is driven by servo 1. Both are direct drive.
import { Manifold, boxM, cylA, union, diff, poly } from './lib.mjs';

export const D = {
  sheet: 5.0,                 // acrylic thickness: MEASURE yours and edit (sold as 5 mm, often 4.6 to 5.3)
  kerfFit: 0.1,               // added to slot widths
  pivotZ: 143,
  gimbalLimitDeg: 8,
  motor: { d: 27.9, len: 30, back: 15 },          // A2212: back face 15 mm above the pivot, so the pivot is at mid-motor
  prop: { r: 127, z: 113, t: 8 },                 // 10 x 4.5: mid-plane 30 mm below the pivot
  servo: { L: 22.8, W: 12.2, H: 22.5, shaft: 5.9, tabL: 32.6, tabT: 2.5, tabFace: 18.5, horn: 30, holes: 27.8 }, // MG90S class
  bearing: { od: 10.1, w: 4 },                    // 623ZZ (3 x 10 x 4)
  deck: { z: 159, half: 84, openX: 58, openY: 35 },
  top: { z: 250 },
  leg: { rIn: 98, w: 10, rLeg: 145, kneeZ: 80, rFoot: 165, topZ: 269 },
  rod: 3,
};
export const AZ = [45, 135, 225, 315];
const P = D.pivotZ, T = D.sheet, S = D.servo;
const DECK_TOP = D.deck.z + T, TOP_TOP = D.top.z + T;
const M3 = 1.7, M3P = 1.25, M2P = 0.8;
export const BRACKET_Z = 6;                       // pillar screw height above a deck's top face

// ------------------------------------------------------------------ laser-cut parts (2D, also extruded for the fit check)
/** Round every corner of a polygon with radius r (limited by the edge lengths): no sharp internal corners in acrylic. */
function fillet(pts, r, n = 5) {
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const d = Math.min(r, lu * 0.4, lv * 0.4);
    const s = [p[0] + (u[0] / lu) * d, p[1] + (u[1] / lu) * d], e = [p[0] + (v[0] / lv) * d, p[1] + (v[1] / lv) * d];
    for (let k = 0; k <= n; k++) { const t = k / n; out.push([(1 - t) ** 2 * s[0] + 2 * t * (1 - t) * p[0] + t * t * e[0], (1 - t) ** 2 * s[1] + 2 * t * (1 - t) * p[1] + t * t * e[1]]); }
  });
  return out;
}
const rect = (cx, cy, w, h, a = 0) => {
  const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
};
const polar = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];

/** Pillar and landing leg in one piece, drawn in the (radius, height) plane. */
export function legProfile() {
  const L = D.leg, ri = L.rIn, ro = L.rIn + L.w, w = L.w, sz = D.deck.z + D.sheet;   // the shoulder rests on the gimbal deck
  const outline = fillet([
    [ri, D.deck.z], [ro, D.deck.z], [ro, sz], [L.rLeg, sz], [L.rLeg, L.kneeZ], [L.rFoot, 0], [L.rFoot + w, 0],
    [L.rLeg + w, L.kneeZ], [L.rLeg + w, sz + w + 1], [ro, sz + w + 1], [ro, L.topZ], [ri, L.topZ],
  ], 4);
  const holes = [[ri + w / 2, DECK_TOP + BRACKET_Z, M3], [ri + w / 2, TOP_TOP + BRACKET_Z, M3], [L.rLeg + (L.rFoot - L.rLeg) * (1 - 60 / L.kneeZ) + w / 2, 60, M3]];
  return { id: 'leg-pillar', qty: 4, outline, slots: [], holes };
}
/** Positions (radius along the diagonal) of the two screws that hold a pillar bracket to a deck. */
export const BRACKET_SCREWS = [D.leg.rIn - 14, D.leg.rIn - 6];
export function gimbalDeck() {
  const holes = [], slots = [];
  for (const a of AZ) {
    slots.push(rect(...polar(D.leg.rIn + D.leg.w / 2 + 1.4, a), D.leg.w + 3, T + D.kerfFit, a));   // a little long: clears the filleted shoulder
    for (const r of BRACKET_SCREWS) holes.push([...polar(r, a), M3]);
  }
  slots.push(fillet(rect(0, 0, 2 * D.deck.openX, 2 * D.deck.openY), 6));
  for (const x of [-12, 12]) for (const y of [45, 49, -43, -48]) holes.push([x, y, M3]);     // servo bracket (+y) and bearing post (-y)
  for (const y of [-12, 12]) slots.push(rect(65, y, 3.2, 10), rect(-65, y, 3.2, 10));        // zip ties: ESC and BEC
  const h = D.deck.half, outline = [[h - 12, -40], [h - 12, 40], [h, 56], [h, h], [56, h], [40, h - 22], [-40, h - 22], [-56, h], [-h, h], [-h, 56],
    [-h + 12, 40], [-h + 12, -40], [-h, -56], [-h, -h], [-56, -h], [-40, -h + 22], [40, -h + 22], [56, -h], [h, -h], [h, -56]];
  return { id: 'deck-gimbal', qty: 1, outline: fillet(outline, 6), slots, holes };
}
export function topDeck() {
  const holes = [], slots = [];
  for (const a of AZ) for (const r of BRACKET_SCREWS) holes.push([...polar(r, a), M3]);
  for (const x of [-18, 18]) for (const y of [-22, 22]) slots.push(rect(x, y, 14, 3.5));     // battery straps
  for (const x of [-32, 32]) for (const y of [-12, 12]) slots.push(rect(x, y, 3.2, 10));     // zip ties: ESP32, IMU
  slots.push(fillet(rect(0, 0, 18, 18), 5));                                                  // wire pass-through
  for (const y of [-32, 32]) slots.push(fillet(rect(0, y, 36, 9), 4));                        // lightening windows
  const arm = [[40, 23], [77.8, 60.8], [60.8, 77.8], [23, 40]], outline = [];                 // square middle with four arms out to the pillars
  for (let q = 0; q < 4; q++) for (const [x, y] of arm) {
    const c = Math.round(Math.cos((q * Math.PI) / 2)), n = Math.round(Math.sin((q * Math.PI) / 2));
    outline.push([x * c - y * n, x * n + y * c]);
  }
  return { id: 'deck-top', qty: 1, outline: fillet(outline, 5), slots, holes };
}
export const LASER = () => [legProfile(), gimbalDeck(), topDeck()];

/** Extrude a flat part (thickness along +z from 0). */
export function flatSolid(p, t = T) {
  const ccw = (q) => { let a = 0; q.forEach((v, i) => { const w = q[(i + 1) % q.length]; a += v[0] * w[1] - w[0] * v[1]; }); return a > 0 ? q : [...q].reverse(); };
  let m = poly(ccw(p.outline), 0, t);
  const cuts = [...p.slots.map((q) => poly(ccw(q), -1, t + 1)), ...p.holes.map(([x, y, r]) => cylA('z', r, -1, t + 1, x, y))];
  return diff(m, cuts);
}
/** A leg standing in the vehicle frame at azimuth a. */
export const legAt = (a) => flatSolid(legProfile()).translate([0, 0, -T / 2]).rotate([90, 0, 0]).rotate([0, 0, a]);

// ------------------------------------------------------------------ printed parts (modelled in the vehicle frame, neutral gimbal)
/** Motor cup: the A2212 hangs under its floor, shaft down. +x face takes the servo-2 horn, -x face carries the M3 pivot bolt. */
export function motorCup() {
  const floor = P + D.motor.back;
  let m = boxM(-20, 20, -20, 20, P - 8, floor + 5);
  m = union([m, cylA('x', 3.2, -23.4, -19.9, 0, P)]);                                           // spacer boss against the bearing
  const cuts = [cylA('z', D.motor.d / 2 + 1.2, P - 20, floor, 0, 0)];
  cuts.push(cylA('z', 6, floor - 1, floor + 6, 0, 0));                                          // shaft end / circlip relief
  for (const [a, r] of [[0, 8], [180, 8], [90, 9.5], [270, 9.5]]) {                            // 16 / 19 mm M3 pattern, radial slots absorb tolerances
    for (let d = -0.6; d <= 0.61; d += 0.3) cuts.push(cylA('z', M3, floor - 1, floor + 6, ...polar(r + d, a + 45)));
  }
  cuts.push(boxM(-9, 9, -21, 21, P - 9, P + 9));                                                // side windows: cooling and motor wires
  cuts.push(cylA('x', M3P, -24, -13, 0, P));                                                    // M3 self-tap for the pivot bolt
  cuts.push(cylA('x', 3.8, 17, 21, 0, P));                                                      // horn hub recess
  for (const y of [-8, -6, 6, 8]) cuts.push(cylA('x', M2P, 14, 21, y, P));                      // pilot holes for the double-arm horn
  return diff(m, cuts);
}
/** Gimbal ring: carries the cup on axis X (servo 2 on +x, bearing on -x); pivots on axis Y (horn on +y, bolt on -y). */
export function gimbalRing() {
  let m = boxM(-30, 31.5, -31, 31, P - 10, P + 10);              // 3.6 mm of wall above and below the servo window
  const cuts = [boxM(-23.5, 27.5, -26, 26, P - 20, P + 20)];
  cuts.push(boxM(20, 33, -S.shaft - 0.35, S.L - S.shaft + 0.35, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3));   // servo 2 window
  for (const y of [S.L / 2 - S.shaft - S.holes / 2, S.L / 2 - S.shaft + S.holes / 2]) cuts.push(cylA('x', M2P, 24, 33, y, P));
  cuts.push(cylA('x', D.bearing.od / 2, -23.5 - D.bearing.w, -23.4, 0, P));                     // bearing seat, open to the inside
  cuts.push(cylA('x', 3.1, -31, -23, 0, P));                                           // access for the M3 pivot bolt head
  cuts.push(cylA('y', M3P, -32, -25, 0, P));                                                    // M3 self-tap for the axis-Y pivot bolt
  for (const x of [-8, -6, 6, 8]) cuts.push(cylA('y', M2P, 25, 32, x, P));                      // horn screws
  cuts.push(cylA('y', 3.8, 29, 32, 0, P));
  let r = diff(m, cuts);
  r = union([r, diff(cylA('y', 3.2, -34.4, -30.9, 0, P), [cylA('y', M3P, -35, -30, 0, P)])]);   // spacer boss against the post bearing
  return r;
}
/** Servo-1 bracket on the deck (+y side). Slotted feet let the servo slide until its horn sits flat on the ring. */
export function servoBracket() {
  const y0 = 38.5, y1 = 42.5;
  const Z = D.deck.z;                                                               // hangs under the deck
  let m = union([boxM(-21, 25, y0, y1, P - 10, Z), boxM(-18, 18, 37, 52, Z - 4, Z)]);
  const cuts = [boxM(-(S.L - S.shaft) - 0.35, S.shaft + 0.35, y0 - 1, y1 + 11, P - S.W / 2 - 0.3, P + S.W / 2 + 0.3)];
  for (const x of [-(S.L / 2 - S.shaft) - S.holes / 2, -(S.L / 2 - S.shaft) + S.holes / 2]) cuts.push(cylA('y', M2P, y0 - 1, y1 + 1, x, P));
  for (const x of [-12, 12]) for (const y of [45, 49]) for (const d of [-1, 0, 1]) cuts.push(cylA('z', M3, Z - 5, Z + 1, x, y + d));
  return diff(m, cuts);
}
/** Bearing post on the deck (-y side): second support of axis Y. */
export function bearingPost() {
  const yi = -34.5, yo = -41, Z = D.deck.z;
  let m = union([boxM(-10, 10, yo, yi, P - 9, Z), boxM(-18, 18, -52, -37, Z - 4, Z)]);
  const cuts = [cylA('y', D.bearing.od / 2, yi - D.bearing.w, yi + 0.1, 0, P), cylA('y', 3.6, yo - 1, yi, 0, P)];
  for (const x of [-12, 12]) for (const y of [-43, -48]) for (const d of [-1, 0, 1]) cuts.push(cylA('z', M3, Z - 5, Z + 1, x, y + d));
  return diff(m, cuts);
}
/** Pillar bracket (8x): grips a pillar and screws to the deck below it. Local frame: pillar on +x (diagonal), deck top at z = 0. */
export function pillarBracket() {
  const ri = D.leg.rIn, g = (T + 0.25) / 2;
  let m = union([boxM(ri - 20, ri, -7, 7, 0, 4), boxM(ri - 3, ri + 10, -g - 3.5, g + 3.5, 0, 12)]);
  const cuts = [boxM(ri, ri + 12, -g, g, -1, 13), cylA('y', M3, -12, 12, ri + D.leg.w / 2, BRACKET_Z)];
  for (const r of BRACKET_SCREWS) cuts.push(cylA('z', M3, -1, 5, r, 0));
  return diff(m, cuts);
}
export const bracketAt = (a, deckTop) => pillarBracket().translate([0, 0, deckTop]).rotate([0, 0, a]);

const footR = D.leg.rFoot + D.leg.w / 2 + 1;
export const FOOT = { r: footR, z: 9, depth: 9, offset: 9 };
/** Cut length of each brace rod: from socket floor to socket floor. */
export const ROD_LENGTH = Math.floor(footR * Math.SQRT2 - 2 * FOOT.offset);
/** Foot (4x): pushes onto the lower end of a leg and holds the two brace rods. Local frame: leg at azimuth 0. */
export function foot() {
  const r = footR;
  let m = union([boxM(r - 9, r + 9, -6, 6, -3, 15), cylA('z', 9, -3, 1, r, 0)]);
  const g = (T + 0.25) / 2;
  // slot follows the leaning leg: the leg's centre line goes from (rFoot + w/2, 0) towards (rLeg + w/2, kneeZ)
  const lean = (Math.atan2(D.leg.rFoot - D.leg.rLeg, D.leg.kneeZ) * 180) / Math.PI;
  const slot = boxM(-D.leg.w / 2 - 0.6, D.leg.w / 2 + 0.6, -g, g, -3, 30).rotate([0, -lean, 0]).translate([D.leg.rFoot + D.leg.w / 2, 0, 0]);
  const cuts = [slot];
  for (const s of [-1, 1]) {                                                                     // sockets along the chords to the neighbouring feet
    cuts.push(cylA('x', (D.rod + 0.1) / 2, FOOT.offset, FOOT.offset + FOOT.depth, 0, 0).rotate([0, 0, s * 135]).translate([r, 0, FOOT.z]));
  }
  return diff(m, cuts);
}
/** Anti-torque vane (4x): clamps on a leg at 60 mm height and reaches in under the prop at a fixed 8 degrees. `hand` +1 or -1 (mirror). */
export function vane(hand = 1) {
  const L = D.leg, g = (T + 0.25) / 2;
  const z = 60, rl = L.rLeg + (L.rFoot - L.rLeg) * (1 - z / L.kneeZ);                           // inner edge of the leg at the clamp height
  let clamp = boxM(rl - 4, rl + L.w + 3, -g - 3, g + 3, z - 8, z + 8);
  const lean = (Math.atan2(L.rFoot - L.rLeg, L.kneeZ) * 180) / Math.PI;
  const slot = boxM(-L.w / 2 - 0.2, L.w / 2 + 0.2, -g, g, -25, 25).rotate([0, -lean, 0]).translate([rl + L.w / 2, 0, z]);
  const blade = boxM(60, rl - 1, -0.8, 0.8, -13, 13).rotate([8 * hand, 0, 0]).translate([0, 0, z]);
  return diff(union([clamp, blade]), [slot, cylA('y', M3, -15, 15, rl + L.w / 2, z)]);
}

// ------------------------------------------------------------------ bought parts as envelopes (fit check and web view)
export const motorEnvelope = () => union([cylA('z', D.motor.d / 2, P + D.motor.back - D.motor.len, P + D.motor.back, 0, 0), cylA('z', 4, D.prop.z - 6, P - 14, 0, 0)]);
export const propEnvelope = () => cylA('z', D.prop.r, D.prop.z - D.prop.t / 2, D.prop.z + D.prop.t / 2, 0, 0);
/** MG90S envelope with the shaft along -x towards the axis, horn face at x = face. */
function servoX(face) {
  const b = face + S.horn;                                                                       // case bottom
  const body = boxM(b - S.H, b, -S.shaft, S.L - S.shaft, -S.W / 2, S.W / 2);
  const tab = boxM(b - S.tabFace, b - S.tabFace + S.tabT, S.L / 2 - S.shaft - S.tabL / 2, S.L / 2 - S.shaft + S.tabL / 2, -S.W / 2, S.W / 2);
  return union([body, tab, cylA('x', 3.6, face, b - S.H + 0.1, 0, 0)]);
}
export const servo2 = () => servoX(20).translate([0, 0, P]);
export const servo1 = () => servoX(31).rotate([0, 0, 90]).translate([0, 0, P]);
export const battery = () => boxM(-36, 36, -18, 18, TOP_TOP + 1, TOP_TOP + 20);                  // 3S 1000 mAh class, about 72 x 35 x 19

// ------------------------------------------------------------------ registry
export const PRINTED = [
  { id: 'motor-cup', qty: 1, build: motorCup, rot: [180, 0, 0], infill: '60 %, 5 walls', mat: 'PETG' },
  { id: 'gimbal-ring', qty: 1, build: gimbalRing, rot: [0, 0, 0], infill: '60 %, 5 walls', mat: 'PETG' },
  { id: 'servo-bracket', qty: 1, build: servoBracket, rot: [-90, 0, 0], infill: '50 %, 5 walls', mat: 'PETG' },
  { id: 'bearing-post', qty: 1, build: bearingPost, rot: [90, 0, 0], infill: '50 %, 5 walls', mat: 'PETG' },
  { id: 'pillar-bracket', qty: 8, build: pillarBracket, rot: [0, 0, 0], infill: '30 %, 4 walls', mat: 'PETG' },
  { id: 'foot', qty: 4, build: foot, rot: [0, 0, 0], infill: '30 %, 3 walls', mat: 'PETG (TPU if you have it)' },
  { id: 'vane-a', qty: 4, build: () => vane(1), rot: [90, 0, 0], infill: '100 %', mat: 'PLA or PETG' },
  { id: 'vane-b', qty: 4, build: () => vane(-1), rot: [90, 0, 0], infill: '100 %', mat: 'PLA or PETG' },
];

/** All solids in the vehicle frame, grouped by what moves. `ax` = cup angle about X, `ay` = ring angle about Y (degrees). */
export function assembly(ax = 0, ay = 0, vaneHand = 1) {
  const tilt = (m, x, y) => m.translate([0, 0, -P]).rotate([x, 0, 0]).rotate([0, y, 0]).translate([0, 0, P]);
  const cup = { cup: motorCup(), motor: motorEnvelope(), prop: propEnvelope() };
  const ring = { ring: gimbalRing(), servo2: servo2() };
  const fixed = {
    deck: flatSolid(gimbalDeck()).translate([0, 0, D.deck.z]), top: flatSolid(topDeck()).translate([0, 0, D.top.z]),
    bracket: servoBracket(), post: bearingPost(), servo1: servo1(), battery: battery(),
  };
  AZ.forEach((a, i) => {
    fixed['leg' + i] = legAt(a);
    fixed['brD' + i] = bracketAt(a, DECK_TOP);
    fixed['brT' + i] = bracketAt(a, TOP_TOP);
    fixed['foot' + i] = foot().rotate([0, 0, a]);
    fixed['vane' + i] = vane(vaneHand).rotate([0, 0, a]);
  });
  AZ.forEach((a, i) => {
    const p0 = polar(FOOT.r, a), p1 = polar(FOOT.r, a + 90), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    fixed['rod' + i] = cylA('x', D.rod / 2, FOOT.offset + 0.1, len - FOOT.offset - 0.1, 0, 0)
      .rotate([0, 0, (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI]).translate([p0[0], p0[1], FOOT.z]);
  });
  const out = { fixed, ring: {}, cup: {} };
  for (const [k, m] of Object.entries(ring)) out.ring[k] = tilt(m, 0, ay);
  for (const [k, m] of Object.entries(cup)) out.cup[k] = tilt(m, ax, ay);
  return out;
}

/** Volume shared between any two bodies at every gimbal pose (0.5 mm3 noise floor). */
export function checkFit(limit = D.gimbalLimitDeg, hand = 1) {
  const issues = [];
  const poses = [];
  for (const ax of [-limit, 0, limit]) for (const ay of [-limit, 0, limit]) poses.push([ax, ay]);
  for (const [ax, ay] of poses) {
    const a = assembly(ax, ay, hand);
    const all = [...Object.entries(a.fixed), ...Object.entries(a.ring), ...Object.entries(a.cup)];
    const bb = all.map(([, m]) => m.boundingBox());
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [n1, n2] = [all[i][0], all[j][0]];
      if ((n1 === 'motor' && n2 === 'prop') || (n1 === 'prop' && n2 === 'motor')) continue;      // the prop sits on the motor shaft
      const A = bb[i], B = bb[j];
      if ([0, 1, 2].some((k) => A.max[k] < B.min[k] || B.max[k] < A.min[k])) continue;
      const v = all[i][1].intersect(all[j][1]).volume();
      if (v > 0.5) issues.push({ ax, ay, a: n1, b: n2, mm3: +v.toFixed(1) });
    }
  }
  return { issues, poses: poses.length };
}
export { Manifold };
