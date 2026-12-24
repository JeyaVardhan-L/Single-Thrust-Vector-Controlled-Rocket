// Design checks for RK-1, computed from the CAD solids. They cover fit, moving clearance, parts left floating,
// print size and the flight numbers that follow from the geometry. They do not cover strength under a crash,
// vibration, aerodynamics or anything a bench has to measure.
import { build, JOINED, LINKS, LIMIT, MOTOR, SERVO, EAR_R, HORN_R, GROUND, FOOT_R, KNEE_R, solveAll, horn, rodSolid, tip } from './rk1.mjs';
import { assemblyMass } from './solids.mjs';

export const REQUIRE = {
  thrustToWeight: 1.5, tipOverDeg: 25, propClearance: 12, groundOverDiameter: 0.6, backlashDeg: 0.3,
  comOffAxisMm: 3, gimbalImbalanceMm: 10, servoTorqueMargin: 4, printBed: [220, 220, 250], overlapMm3: 1,
};
const PRINT = { BALL_PLAY_MM: 0.1, BEARING_FRICTION_NM: 0.01 };          // assumed, to be measured at the bench
const G = 9.80665;

const pose = (p, s, ax, ay) => (p.group === 'tube' ? s.rotate([ax, 0, 0]).rotate([0, ay, 0]) : p.group === 'ring' ? s.rotate([0, ay, 0]) : s);
const near = (A, B, gap) => ![0, 1, 2].some((k) => A.max[k] + gap < B.min[k] || B.max[k] + gap < A.min[k]);

export function poses(step = LIMIT) {
  const out = [];
  for (let ax = -LIMIT; ax <= LIMIT; ax += step) for (let ay = -LIMIT; ay <= LIMIT; ay += step) out.push([ax, ay]);
  return out;
}

export function check(parts = build(), list = poses()) {
  const joined = new Set(JOINED.flatMap(([a, b]) => [a + '/' + b, b + '/' + a]));
  const hard = parts.filter((p) => !p.soft);
  const overlaps = {};
  let clearance = Infinity, clearanceAt = '', linkError = 0, travel = 0;

  for (const [ax, ay] of list) {
    const bodies = hard.map((p) => ({ id: p.id, group: p.group, s: pose(p, p.solid, ax, ay), sweep: p.sweep && pose(p, p.sweep, ax, ay) }));
    solveAll(ax, ay).forEach((q, i) => {
      linkError = Math.max(linkError, q.error); travel = Math.max(travel, Math.abs(q.deg));
      bodies.push({ id: 'rod' + i, group: 'link', s: rodSolid(q.tip, q.ear) });
      bodies.push({ id: 'horn' + i, group: 'link', s: horn(LINKS[i], q.deg) });
    });
    const bb = bodies.map((b) => b.s.boundingBox());
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j];
      if (joined.has(a.id + '/' + b.id) || !near(bb[i], bb[j], 0)) continue;
      const v = a.s.intersect(b.s).volume();
      if (v > REQUIRE.overlapMm3) overlaps[a.id + ' / ' + b.id] = Math.max(overlaps[a.id + ' / ' + b.id] || 0, +v.toFixed(1));
    }
    // the swept disc of each propeller against everything that is not part of the motor
    for (const p of bodies.filter((b) => b.sweep)) {
      const pb = p.sweep.boundingBox();
      bodies.forEach((o, i) => {
        if (/^(motor|shaft|prop|spinner)/.test(o.id) || !near(pb, bb[i], REQUIRE.propClearance + 30)) return;
        const d = p.sweep.minGap(o.s, REQUIRE.propClearance + 30);
        if (d < clearance) { clearance = d; clearanceAt = `${p.id} to ${o.id} at (${ax}, ${ay})`; }
      });
    }
  }

  // nothing may float: every part must be reachable from the frame through parts it touches
  const nodes = parts.filter((p) => p.id !== 'hardware').map((p) => ({ id: p.id, s: p.solid }));
  solveAll(0, 0).forEach((q, i) => nodes.push({ id: 'rod' + i, s: rodSolid(q.tip, q.ear, 1.2, 0) }, { id: 'horn' + i, s: horn(LINKS[i], q.deg) }));
  const seen = new Set(['frame']), queue = [nodes.find((n) => n.id === 'frame')];
  while (queue.length) {
    const a = queue.pop(), A = a.s.boundingBox();
    for (const b of nodes) {
      if (seen.has(b.id) || !near(A, b.s.boundingBox(), 1) || a.s.minGap(b.s, 2) > 0.8) continue;
      seen.add(b.id); queue.push(b);
    }
  }
  const floating = nodes.filter((n) => !seen.has(n.id)).map((n) => n.id);

  const printed = parts.filter((p) => p.printed);
  const bodiesPerPart = Object.fromEntries(printed.map((p) => [p.id, p.solid.decompose().length]));
  const broken = printed.filter((p) => bodiesPerPart[p.id] !== (p.qty || 1)).map((p) => `${p.id}: ${bodiesPerPart[p.id]} bodies`);
  const tooBig = printed.filter((p) => { const b = p.solid.decompose()[0].boundingBox(); return [0, 1, 2].some((k) => b.max[k] - b.min[k] > REQUIRE.printBed[k]); }).map((p) => p.id);

  const all = assemblyMass(parts);
  const gim = assemblyMass(parts.filter((p) => p.group === 'tube'));
  const mass = all.g / 1000, weight = mass * G;
  const height = all.com[2] - GROUND;                                       // centre of mass above the ground
  const stance = FOOT_R * Math.SQRT1_2;                                     // nearest edge of the square of feet
  const lever = all.com[2] / 1000;                                          // pivot to centre of mass, m
  const hover = weight;
  const authority = (hover * lever * Math.sin((6.5 * Math.PI) / 180)) / all.inertia[0][0];
  const lowest = Math.min(...parts.filter((p) => p.sweep).map((p) => p.sweep.boundingBox().min[2]));
  const bigProp = Math.max(...MOTOR.props.map((p) => p.d));
  const gimbalTorque = (gim.g / 1000) * G * (Math.hypot(...gim.com) / 1000) + PRINT.BEARING_FRICTION_NM + gim.inertia[0][0] * 100;
  const ratio = EAR_R / HORN_R;
  const disc = Math.PI * (bigProp / 2000) ** 2;
  const hoverPower = (hover ** 1.5 / Math.sqrt(2 * 1.225 * disc)) / 0.5;   // momentum theory, figure of merit 0.5 (assumed)

  const numbers = {
    mass_kg: +mass.toFixed(3),
    com_mm: all.com.map((v) => +v.toFixed(1)),
    inertia_kgm2: [0, 1, 2].map((i) => +all.inertia[i][i].toFixed(5)),
    thrust_to_weight: +(MOTOR.thrustN / weight).toFixed(2),
    tip_over_deg: +((Math.atan2(stance, height) * 180) / Math.PI).toFixed(1),
    foot_width_mm: Math.round(2 * stance),
    height_mm: Math.round(Math.max(...parts.map((p) => p.solid.boundingBox().max[2])) - GROUND),
    pivot_height_mm: -GROUND,
    lever_mm: +(lever * 1000).toFixed(1),
    prop_clearance_mm: +clearance.toFixed(1),
    lowest_prop_mm: Math.round(lowest - GROUND),
    ground_over_diameter: +((lowest - GROUND) / bigProp).toFixed(2),
    servo_travel_deg: +travel.toFixed(1),
    gimbal_rate_deg_s: Math.round(60 / SERVO.secPer60 / ratio),
    backlash_deg: +((PRINT.BALL_PLAY_MM / EAR_R) * (180 / Math.PI)).toFixed(2),
    gimbal_imbalance_mm: +Math.hypot(...gim.com).toFixed(1),
    gimbal_torque_nm: +gimbalTorque.toFixed(3),
    servo_torque_margin: +((SERVO.kgcm * 0.0981 * ratio) / gimbalTorque).toFixed(0),
    authority_rad_s2: +authority.toFixed(1),
    hover_power_w: Math.round(hoverPower),
    hover_minutes: +(((2.2 * 11.1 * 0.8) / (hoverPower + 8)) * 60).toFixed(1),   // 80 % of 24 Wh, 8 W of electronics
    link_error_mm: +linkError.toFixed(4),
    knee_radius_mm: KNEE_R,
  };

  const failures = [
    ...Object.entries(overlaps).map(([k, v]) => `overlap ${k}: ${v} mm3`),
    ...floating.map((f) => `floating part: ${f}`),
    ...broken, ...tooBig.map((t) => `does not fit the print bed: ${t}`),
  ];
  const need = (ok, text) => { if (!ok) failures.push(text); };
  need(clearance >= REQUIRE.propClearance, `propeller clearance ${clearance.toFixed(1)} mm (${clearanceAt})`);
  need(numbers.thrust_to_weight >= REQUIRE.thrustToWeight, `thrust to weight ${numbers.thrust_to_weight}`);
  need(numbers.tip_over_deg >= REQUIRE.tipOverDeg, `tip-over angle ${numbers.tip_over_deg}`);
  need(Math.hypot(all.com[0], all.com[1]) <= REQUIRE.comOffAxisMm, `centre of mass ${all.com[0].toFixed(1)}, ${all.com[1].toFixed(1)} mm off the thrust axis`);
  need(all.com[2] > 30, 'centre of mass must be above the pivot');
  need(numbers.gimbal_imbalance_mm <= REQUIRE.gimbalImbalanceMm, `gimbal imbalance ${numbers.gimbal_imbalance_mm} mm`);
  need(numbers.ground_over_diameter >= REQUIRE.groundOverDiameter, `lower propeller ${numbers.ground_over_diameter} diameters above ground`);
  need(numbers.backlash_deg <= REQUIRE.backlashDeg, `linkage play ${numbers.backlash_deg} deg`);
  need(numbers.servo_torque_margin >= REQUIRE.servoTorqueMargin, `servo torque margin ${numbers.servo_torque_margin}`);
  need(linkError < 0.01, `linkage does not close: ${linkError} mm`);
  return { failures, numbers, clearanceAt, overlaps, floating };
}

export { tip };
