// V2: the look of the main rocket (tall stack on four black rods, splayed legs, tan plates) on V1's geared gimbal.
// Structure: four one-piece legs tied at three levels (base plate, gimbal deck, guard ring) and a stack on four M5 threaded rods.
// Millimetres, z up, ground at 0. Gimbal parts and their pivot are V1's, unchanged.
import { Manifold, CrossSection, cylA, union, diff } from './lib.mjs';
import * as G from './v1.mjs';

export const D = { ...G.D, leg: { rOut: 150, w: 16, foot: 272 }, base: 300, plates: [390, 470, 550], rod: { r: 66, d: 5, tube: 8, from: 290, to: 590 }, guard: { z: 102, in: 162, out: 190 } };
export const { AZ, DECK_Z, ratio, centre, FRAME_BOLTS } = G;
export const PRINTED = G.PRINTED.map((p) => (p.id === 'foot-boot' ? { ...p, build: () => footBoot(0) } : p));
const t = D.t, slot = t + D.fit, P = D.pivotZ;
const rect = (x0, x1, y0, y1) => CrossSection.square([x1 - x0, y1 - y0]).translate([x0, y0]);
const round = (cs, r) => cs.offset(r, 'Round', 2, 48).offset(-r, 'Round', 2, 48);
const circle = (r, x = 0, y = 0) => CrossSection.circle(r, 96).translate([x, y]);
const RODS = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([x, y]) => [x * D.rod.r, y * D.rod.r]);

export function legProfile() {
  let s = round(CrossSection.ofPolygons([[[52, 318], [52, 286], [150, 266], [150, 130], [250, 0], [272, 0], [166, 138], [166, 292], [72, 318]]], 'NonZero'), 3);
  s = s.subtract(rect(50, 60, D.base, D.base + slot));
  s = s.subtract(rect(149, 158, DECK_Z, DECK_Z + slot));
  return s.subtract(rect(181, 215, D.guard.z, D.guard.z + slot));
}
export function stackPlate(kind) {
  let p = CrossSection.square([110.3, 110.3], true).rotate(45);          // corners on the rods, as on RK-1
  if (kind === 'base') p = p.add(CrossSection.square([120, 120], true));
  const cut = (c) => { p = p.subtract(c); };
  const box = (w, h, x, y) => cut(CrossSection.square([w, h], true).translate([x, y]));
  for (const [x, y] of RODS) cut(circle(2.7, x, y));
  if (kind === 'base') { for (const a of AZ) cut(rect(60, 90, -slot / 2, slot / 2).rotate(a)); cut(circle(20)); }
  if (kind === 'battery') { for (const x of [-26, 26]) for (const y of [-24, 24]) box(14, 4, x, y); box(18, 12, 0, 22); box(18, 12, 0, -22); }
  if (kind === 'brain') { for (const x of [-33, 33]) for (const y of [-14, 14]) box(3.5, 11, x, y); box(20, 20, 0, 0); }
  return p;
}
export function guardRing() {
  let r = circle(D.guard.out).subtract(circle(D.guard.in));
  for (const a of AZ) r = r.subtract(rect(150, 181, -slot / 2, slot / 2).rotate(a));
  return r;
}
export const LASER = () => [
  { id: 'leg', qty: 4, t, cs: legProfile() },
  { id: 'gimbal-deck', qty: 1, t, cs: G.deck() },
  { id: 'guard-ring', qty: 1, t, cs: guardRing() },
  ...['base', 'battery', 'brain'].map((k) => ({ id: 'plate-' + k, qty: k === 'brain' ? 2 : 1, t, cs: stackPlate(k) })),
];
export const flatSolid = G.flatSolid;
export const legAt = (a) => Manifold.extrude(legProfile(), t).translate([0, 0, -t / 2]).rotate([90, 0, 0]).rotate([0, 0, a]);
export function footBoot(a = 45) {
  const m = Manifold.cube([30, 18, 15]).translate([245, -9, 0]);
  return diff(m, [Manifold.extrude(legProfile(), t + 0.2).translate([0, 0, -(t + 0.2) / 2]).rotate([90, 0, 0]).translate([0, 0, 3])]).rotate([0, 0, a]);
}
const levels = [D.base, ...D.plates];
const rods = () => union(RODS.flatMap(([x, y]) => [cylA('z', D.rod.d / 2, D.rod.from, D.rod.to, x, y), Manifold.sphere(5.5, 24).translate([x, y, D.rod.to + 4])]));
const spacers = () => union(RODS.flatMap(([x, y]) => levels.slice(1).map((z, i) => diff(cylA('z', D.rod.tube / 2, levels[i] + t, z, x, y), [cylA('z', 2.7, levels[i], z + 1, x, y)]))));
const nuts = () => union(RODS.flatMap(([x, y]) => [D.base - 4, D.plates[2] + t].map((z) => diff(cylA('z', 4.6, z, z + 4, x, y), [cylA('z', 2.6, z - 1, z + 5, x, y)]))));

export function PARTS() {
  const v1 = Object.fromEntries(G.PARTS().map((p) => [p.id, p]));
  const TAN = 0xd9b46a, BLACK = 0x23252b;
  const plate = (k, z) => Manifold.extrude(stackPlate(k), t).translate([0, 0, z]);
  const p = (id, name, color, group, explode, solid, desc) => ({ id, name, color, group, explode, solid, desc });
  const same = (id, explode, over = {}) => ({ ...v1[id], explode, ...over });
  const up = (id, dz, explode) => ({ ...v1[id], explode, solid: v1[id].solid.translate([0, 0, dz]) });
  return [
    up('brain', D.plates[2] - G.D.plates[2], [0, 0, 210]),
    p('nuts', 'M5 nuts', 0x9aa3af, 'fixed', [0, 0, 185], nuts(), 'Eight nuts clamp the whole stack. Nylock on top.'),
    p('plate-brain', 'Top plate', TAN, 'fixed', [0, 0, 165], plate('brain', D.plates[2]), 'Laser cut.'),
    up('battery', D.plates[1] - G.D.plates[1], [0, 0, 130]),
    p('plate-battery', 'Battery plate', 0xc99a4b, 'fixed', [0, 0, 105], plate('battery', D.plates[1]), 'Laser cut. Battery on top, ESCs underneath.'),
    p('spacers', 'Spacer tubes (12)', BLACK, 'fixed', [0, 0, 75], spacers(), '8 mm tube with 6 mm bore, cut to length. They set the plate spacing.'),
    p('rods', 'M5 threaded rods (4)', BLACK, 'fixed', [0, 0, 130], rods(), '300 mm each, through the tubes, with a cap on top. No glue, no printed joints.'),
    p('plate-middle', 'Lower stack plate', 0xe0562b, 'fixed', [0, 0, 55], plate('brain', D.plates[0]), 'Laser cut. Receiver of the servo and power wiring.'),
    p('plate-base', 'Base plate', 0xe9a23b, 'fixed', [0, 0, 20], plate('base', D.base), 'Laser cut. Top tie of the four legs and foot of the stack.'),
    p('legs', 'Legs (4, one piece each)', TAN, 'fixed', [120, 120, 0], union(AZ.map(legAt)), 'Laser cut. Arm, side post and splayed foot in one piece.'),
    p('feet', 'Foot boots (4)', 0xd6336c, 'fixed', [150, 150, -60], union(AZ.map((a) => footBoot(a))), 'Printed, TPU if possible.'),
    p('guard-ring', 'Guard and brace ring', 0xa97b35, 'fixed', [0, 0, -190], Manifold.extrude(guardRing(), t).translate([0, 0, D.guard.z]), 'Laser cut. Ties the legs low down and surrounds the lower propeller.'),
    same('deck', [0, 0, -90], { color: 0xb98a45, name: 'Gimbal deck' }),
    same('gimbal-frame', [0, 0, -40]), same('servo-a', [0, -110, -40]), same('pinion-b', [0, -70, -40]), same('ring', [0, 0, 20]), same('servo-b', [110, 0, 20]),
    same('pinion-a', [60, 0, 20]), same('cradle', [0, 0, -120]), same('motor-plates', [0, 0, -150]), same('motor-top', [0, 0, 60]), same('motor-bottom', [0, 0, -240]),
  ];
}

/** Overlaps at gimbal poses, with both prop discs and the pinions turned as the gears turn them. */
export function checkFit(limit = D.gimbalLimitDeg, step = limit) {
  const parts = PARTS(), issues = [], mesh = [];
  const tilt = (m, ax, ay) => m.translate([0, 0, -P]).rotate([ax, 0, 0]).rotate([0, ay, 0]).translate([0, 0, P]);
  const turn = (q, ax, ay) => {
    const s = q.spin; if (!s) return q.solid;
    const r = [0, 0, 0]; r['xyz'.indexOf(s.axis)] = s.ratio * (s.of === 'ax' ? ax : ay);
    return q.solid.translate(s.at.map((v) => -v)).rotate(r).translate(s.at);
  };
  const disc = (s) => cylA('z', D.prop.r, P + s * D.prop.off - D.prop.t / 2, P + s * D.prop.off + D.prop.t / 2, 0, 0);
  const joined = [/^legs\/(deck|plate-base|feet|guard-ring)$/, /^(rods|spacers|nuts)\/(rods|spacers|nuts|plate-)/, /^plate-.*\/(rods|spacers|nuts)$/,
    /motor-(top|bottom)\/motor-plates/, /servo-a\/(gimbal-frame|pinion-b)/, /servo-b\/(ring|pinion-a)/, /deck\/gimbal-frame/];
  for (let ax = -limit; ax <= limit; ax += step) for (let ay = -limit; ay <= limit; ay += step) {
    const bodies = parts.map((q) => { const m = turn(q, ax, ay); return [q.id, q.group === 'fixed' ? m : q.group === 'ring' ? tilt(m, 0, ay) : tilt(m, ax, ay)]; });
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
