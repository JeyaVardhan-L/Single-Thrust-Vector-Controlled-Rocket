// V3 to V7 complete builds: an RK-1 style airframe around each gimbal mechanism of mech.mjs.
// Contra-rotating pair in a cage under the gimbal, a braced deck, four legs with a guard ring, three plates on four rods.
import { CrossSection, boxM, cylA, union, diff } from './lib.mjs';
import { INFO, bar, motorBelow, propBelow } from './mech.mjs';

const D2R = Math.PI / 180;
const at = (r, a, z) => [r * Math.cos(a * D2R), r * Math.sin(a * D2R), z];
const LEG_AZ = [45, 135, 225, 315], CAGE_AZ = [0, 120, 240];
const ROD_R = 75, CAGE_R = 92, FOOT_R = 205;
const P = (id, name, color, group, solid, explode, printed = false, desc = '') => ({ id, name, color, group, solid, explode, printed, desc });

/** Where each mechanism bolts to the deck: deck underside height and its four screw positions. */
const MOUNTS = {
  v3: { z: -10, pts: LEG_AZ.map((a) => at(40, a, 0)) },
  v4: { z: 45, pts: [[14, 20], [-14, 20], [-14, -20], [14, -20]].map(([x, y]) => [x, y, 0]) },
  v5: { z: -10, pts: LEG_AZ.map((a) => at(40, a, 0)) },
  v6: { z: -10, pts: LEG_AZ.map((a) => at(40, a, 0)) },
  v7: { z: 35, pts: LEG_AZ.map((a) => at(34, a, 0)) },
};

/** Flat bar in the x-y plane from a to b. */
const strap = (a, b, w, z0, h) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  return union([boxM(0, l, -w / 2, w / 2, 0, h).rotate([0, 0, Math.atan2(dy, dx) / D2R]).translate([a[0], a[1], z0]),
    cylA('z', w / 2, z0, z0 + h, a[0], a[1]), cylA('z', w / 2, z0, z0 + h, b[0], b[1])]);
};

function deck(m) {
  const z = m.z, corners = LEG_AZ.map((a) => at(ROD_R, a, 0));
  const solid = union([
    ...corners.map((c, i) => strap(c, corners[(i + 1) % 4], 9, z, 5)),
    ...m.pts.map((p, i) => strap(p, corners[i], 10, z, 5)),
    ...corners.map(([x, y]) => cylA('z', 10, z - 6, z + 5, x, y)),
  ]);
  return diff(solid, [...m.pts.map(([x, y]) => cylA('z', 1.7, z - 5, z + 12, x, y)), ...corners.map(([x, y]) => cylA('z', 3.05, z - 10, z + 12, x, y)),
    ...LEG_AZ.map((a) => bar(at(ROD_R + 1, a, z - 1), at(ROD_R + 24, a, z - 1 - 23 * legSlope(z)), 4.1))]);
}
const FOOT_Z = -265;
const legSlope = (z) => (z - FOOT_Z) / (FOOT_R - ROD_R);              // mm down per mm out

function plate(z, cuts = []) {
  const corners = LEG_AZ.map((a) => at(ROD_R, a, 0)), s = (ROD_R - 4) * Math.SQRT1_2;
  const solid = union([boxM(-s, s, -s, s, z, z + 3), ...corners.map(([x, y], i) => union([cylA('z', 7, z, z + 3, x, y), strap([x, y], at(s, LEG_AZ[i], 0), 10, z, 3)]))]);
  return diff(solid, [...corners.map(([x, y]) => cylA('z', 3.05, z - 1, z + 4, x, y)), ...cuts]);
}
const slot = (x, y, w, h, z) => boxM(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 1, z + 4);

/** Cage plate: hub that takes the motor screws, three arms out to the cage tubes. */
function cagePlate(z) {
  const arms = CAGE_AZ.map((a) => strap([0, 0], at(CAGE_R, a, 0), 9, z, 4));
  const solid = union([cylA('z', 17, z, z + 4, 0, 0), ...arms, ...CAGE_AZ.map((a) => cylA('z', 6, z, z + 4, ...at(CAGE_R, a, 0).slice(0, 2)))]);
  return diff(solid, [...[[8, 0], [-8, 0], [0, 9.5], [0, -9.5]].map(([x, y]) => cylA('z', 1.7, z - 1, z + 5, x, y)), cylA('z', 4.5, z - 1, z + 5, 0, 0),
    ...CAGE_AZ.map((a) => cylA('z', 2.55, z - 1, z + 5, ...at(CAGE_R, a, 0).slice(0, 2)))]);
}

export function vehicle(id) {
  const mech = INFO[id].build(), m = MOUNTS[id];
  const carrierPart = mech.parts.find((p) => p.id === 'carrier');
  const z0 = carrierPart.solid.boundingBox().min[2];                   // bottom of the motor carrier
  const zTop = z0 - 4, zBot = z0 - 82;                                  // undersides of the two cage plates

  const gimbal = mech.parts.filter((p) => !['motor', 'prop'].includes(p.id));
  const stackZ = [112, 170, 228];
  const guardZ = zBot - 42;
  const legR = (z) => ROD_R + (m.z - z) / legSlope(m.z);
  const footR = FOOT_R;

  const legs = union(LEG_AZ.map((a) => bar(at(ROD_R + 2, a, m.z - 2), at(footR, a, FOOT_Z), 4)));
  const feet = union(LEG_AZ.map((a) => { const [x, y] = at(footR, a, 0); return diff(union([cylA('z', 11, FOOT_Z - 14, FOOT_Z - 10, x, y), cylA('z', 6.5, FOOT_Z - 12, FOOT_Z + 8, x, y)]), [bar(at(footR - 20, a, FOOT_Z + 20 * legSlope(m.z)), at(footR, a, FOOT_Z), 4.1)]); }));
  const gr = legR(guardZ);
  const arc = (a0) => {
    const ring = CrossSection.circle(3.5, 20).translate([gr, 0]).revolve(96, 90).rotate([0, 0, a0]).translate([0, 0, guardZ]);
    const clamps = union([a0, a0 + 90].map((a) => { const [x, y] = at(gr, a, 0); return cylA('z', 8, guardZ - 6, guardZ + 6, x, y); }));
    const wedge = [bar(at(legR(guardZ + 20), a0, guardZ + 20), at(legR(guardZ - 20), a0, guardZ - 20), 4.1), bar(at(legR(guardZ + 20), a0 + 90, guardZ + 20), at(legR(guardZ - 20), a0 + 90, guardZ - 20), 4.1)];
    const keep = diff(union([ring, clamps]), wedge);
    return keep.trimByPlane([-Math.sin(a0 * D2R), Math.cos(a0 * D2R), 0], 0.2).trimByPlane([Math.sin((a0 + 90) * D2R), -Math.cos((a0 + 90) * D2R), 0], 0.2);
  };
  const guard = union(LEG_AZ.map(arc));
  const rods = union(LEG_AZ.map((a) => { const [x, y] = at(ROD_R, a, 0); return cylA('z', 3, m.z - 6, stackZ[2] + 12, x, y); }));
  const struts = union(CAGE_AZ.map((a) => { const [x, y] = at(CAGE_R, a, 0); return cylA('z', 2.5, zBot, zTop + 4, x, y); }));

  const parts = [
    ...gimbal.map((p) => ({ ...p })),
    P('deck', 'Deck frame', 0, 'fixed', deck(m), [0, 0, m.z > 0 ? 70 : -25], true, 'Carries the gimbal, the four legs and the four stack rods.'),
    P('legs', 'Legs, 8 mm carbon tube (4)', 0, 'fixed', legs, [0, 0, -60], false, 'Glue into the deck sockets and the feet.'),
    P('feet', 'Feet (4)', 0, 'fixed', feet, [0, 0, -110], true, 'Print in TPU.'),
    P('guard', 'Guard ring, four arcs', 0, 'fixed', guard, [0, 0, -150], true, 'Clamps all four legs at one height and keeps things out of the lower prop.'),
    P('rods', 'Stack rods, 6 mm carbon (4)', 0, 'fixed', rods, [0, 0, 40], false),
    P('plate-esc', 'Plate 1: two ESCs and BEC', 0, 'fixed', plate(stackZ[0], [slot(0, 0, 14, 40, stackZ[0]), slot(-32, 0, 4, 24, stackZ[0]), slot(32, 0, 4, 24, stackZ[0])]), [0, 0, 100], true),
    P('plate-battery', 'Plate 2: battery', 0, 'fixed', plate(stackZ[1], [slot(-24, 0, 4, 24, stackZ[1]), slot(24, 0, 4, 24, stackZ[1])]), [0, 0, 160], true),
    P('plate-brain', 'Plate 3: ESP32 and IMU', 0, 'fixed', plate(stackZ[2], [-1, 1].flatMap((i) => [-1, 1].map((j) => cylA('z', 1.25, stackZ[2] - 1, stackZ[2] + 4, i * 22, j * 11)))), [0, 0, 220], true),
    P('escs', 'ESCs and BEC', 0, 'fixed', union([boxM(-30, -6, -26, 26, stackZ[0] + 3, stackZ[0] + 11), boxM(6, 30, -26, 26, stackZ[0] + 3, stackZ[0] + 11)]), [0, 0, 125]),
    P('battery', 'Battery, 3S 1300 mAh', 0, 'fixed', boxM(-36, 36, -18, 18, stackZ[1] + 3, stackZ[1] + 29), [0, 0, 190]),
    P('electronics', 'ESP32 DevKit and IMU', 0, 'fixed', union([boxM(-26, 26, -14, 14, stackZ[2] + 3, stackZ[2] + 9), boxM(-9, 9, 16, 34, stackZ[2] + 3, stackZ[2] + 6)]), [0, 0, 250]),
    P('cage-top', 'Cage plate, upper', 0, 'tube', cagePlate(zTop), [0, 0, -80], true, 'Bolts under the motor carrier together with the upper motor.'),
    P('cage-struts', 'Cage tubes, 5 mm carbon (3)', 0, 'tube', struts, [90, 0, -110], false),
    P('motor', 'Upper motor, 2212 class', 0, 'tube', motorBelow(zTop), [0, 0, -115]),
    P('prop', 'Upper propeller, 6 inch', 0, 'tube', propBelow(zTop, 6), [0, 0, -150]),
    P('cage-bottom', 'Cage plate, lower', 0, 'tube', cagePlate(zBot), [0, 0, -185], true),
    P('motor-lower', 'Lower motor, opposite rotation', 0, 'tube', motorBelow(zBot), [0, 0, -220]),
    P('prop-lower', 'Lower propeller, opposite pitch', 0, 'tube', propBelow(zBot, 6).rotate([0, 0, 90]), [0, 0, -255]),
  ];
  // parts that touch by design: screwed, glued or clamped together
  const joined = [...mech.joined.filter(([a, b]) => ![a, b].includes('motor') && ![a, b].includes('prop')),
    ['deck', 'base'], ['deck', 'legs'], ['deck', 'rods'], ['legs', 'rods'], ['legs', 'feet'], ['legs', 'guard'], ['rods', 'plate-esc'], ['rods', 'plate-battery'], ['rods', 'plate-brain'],
    ['plate-esc', 'escs'], ['plate-battery', 'battery'], ['plate-brain', 'electronics'], ['carrier', 'cage-top'], ['carrier', 'motor'], ['cage-top', 'motor'], ['cage-top', 'cage-struts'],
    ['cage-bottom', 'cage-struts'], ['cage-bottom', 'motor-lower'], ['motor', 'prop'], ['motor-lower', 'prop-lower']];
  return { ...mech, parts, joined, span: { propClear: zTop - 44 - (zBot + 4) } };
}

/** Estimated all-up mass in grams: printed volume at 60 % solid PETG, bought parts from typical values. */
export function mass(model) {
  const bought = { 'servo-a': 14, 'servo-b': 14, legs: 4 * 17, rods: 4 * 10, 'cage-struts': 3 * 3, escs: 95, battery: 105, electronics: 18, motor: 55, 'motor-lower': 55, prop: 7, 'prop-lower': 7 };
  const printed = model.parts.filter((p) => p.printed).reduce((s, p) => s + (p.solid.volume() / 1000) * 1.27 * 0.6, 0);
  const rest = model.parts.reduce((s, p) => s + (bought[p.id] || 0), 0);
  return Math.round((printed + rest + 50) / 10) * 10;                // + wires and screws
}
