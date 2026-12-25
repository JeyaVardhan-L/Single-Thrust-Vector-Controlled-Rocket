// RK-1 as a "build": what the exporter and the website need beyond the solids.
import * as R from './rk1.mjs';
import { check } from './check.mjs';

const spec = {
  joined: R.JOINED, limit: R.LIMIT, solve: R.solveAll, horn: (i, deg) => R.horn(R.LINKS[i], deg), rodSolid: (a, b, trim) => R.rodSolid(a, b, 1.2, trim ?? 4),
  ownMotor: () => /^(motor|shaft|prop|spinner)/,                              // one motor turns both propellers
  thrustN: R.MOTOR.thrustN, ground: R.GROUND, footR: R.FOOT_R, playMm: 0.1, leverRadius: R.EAR_R, ratio: R.EAR_R / R.HORN_R,
  servo: R.SERVO, energyWh: 2.2 * 11.1, electronicsW: 8, maxImbalanceMm: 10, extra: { knee_radius_mm: R.KNEE_R },
};

export const rk1 = {
  id: 'rk1',
  name: 'RK-1',
  tagline: 'Contra-rotating thrust-vector hopper',
  text: 'One concentric-shaft motor with two contra-rotating propellers in a two-axis gimbal, pushrod driven, under a carbon stack with the battery, flight computer and two RTK GNSS antennas.',
  limit: R.LIMIT,
  links: R.LINKS,
  parts: R.build,
  check: (parts, poses) => check(parts, spec, poses),
  servoDeg: (ax, ay) => R.solveAll(ax, ay).map((q) => q.deg),
  rot: { carrier: [180, 0, 0] },
  buy: [
    [`${R.MOTOR.name} motor, with its 10x5E and 9x7R propellers`, 1, 'two ESC channels; bolts on a 43 mm circle'],
    ['ESC, 30 A, 3S', 2, 'the maker asks for at least 25 A each'],
    ['LiPo battery, 3S 2200 mAh, 60C or better, XT60', 1, 'motor peak is about 40 A'],
    [`${R.SERVO.name} servo with its arm`, 2, 'set the arm hole at 20 mm radius'],
    ['Teensy 4.1', 1, 'flight computer'],
    ['ICM-42688-P IMU breakout', 1, 'mounted on the thrust axis'],
    ['RTK GNSS receiver (u-blox ZED-X20P, RTK at 20 Hz) with antenna', 2, 'one for position, the pair for heading; needs a base station'],
    ['Optical flow and rangefinder module', 1, 'for flying where GNSS cannot'],
    ['ExpressLRS receiver', 1, 'control link and kill switch'],
    ['Voltage regulator, 8.4 V, 5 A', 1, 'servos'],
    ['Carbon tube 8/6 mm', '3 m', 'rods, outriggers, legs'],
    ['Carbon tube 5/3 mm', '1 m', 'braces'],
    ['Bearing 3 x 7 x 3 mm (683ZZ)', 4, 'both gimbal axes'],
    ['Steel dowel pin 3 x 12 mm', 4, 'both gimbal axes'],
    ['Ball-link pushrod, M2', 2, `${R.LINKS[0].rod.toFixed(1)} mm between ball centres`],
    ['M3 screws, nuts and heat-set inserts', '1 set', 'clamps and motor mount'],
    ['M2 x 8 screws', 4, 'servo clamps'],
  ],
  steps: [
    ['Print and cut', 'Print the parts below. Cut four rods, four outriggers, four legs and four braces to length; the drawing shows each.', []],
    ['Gimbal', 'Press the bearings into the ring and frame. Hang the motor carrier in the ring on two steel pins, then the ring in the frame. Each axis must swing freely with no rattle.', ['frame', 'ring', 'carrier', 'pins-ring', 'pins-frame', 'bearings-ring', 'bearings-frame']],
    ['Servos and pushrods', 'Set each servo on its ledge and clamp it with two M2 screws. Centre them with power, fit the arms level, then set each pushrod length so the motor hangs straight.', ['servo-a', 'servo-b', 'servo-clamps', 'frame', 'carrier']],
    ['Legs', 'Push the outriggers into the frame and clamp them. Fit the knees, legs and feet. Leave the braces for the next step.', ['outriggers', 'knees', 'legs', 'feet', 'frame']],
    ['Stack', 'Slide the rods into the frame, then the five plates at the heights in the drawing, clamping each. Slide each brace in from the outside of its knee to the battery plate and glue it: they set the stance.', ['rods', 'plate-power', 'plate-battery', 'plate-avionics', 'plate-nav', 'plate-top', 'braces']],
    ['Electronics', 'Mount the ESCs and regulator, the flight computer with the IMU on the axis, the receivers, antennas, light ring and the downward sensor. Do not connect the battery.', ['escs', 'bec', 'carrier-board', 'teensy', 'imu', 'gnss', 'radio', 'antennas', 'mast', 'led-ring', 'flow']],
    ['Wire and check', 'Wire with slack loops at the gimbal. Move both axes by hand through 7 degrees: nothing may pull. Weigh it and check the balance.', ['wires-motor', 'wires-power']],
    ['Motor last', 'Bolt the motor to the carrier. Propellers go on only for the thrust stand, after every check in the bench plan.', ['motor', 'motor-band', 'shaft', 'spinner', 'prop-rear', 'prop-front', 'carrier']],
  ],
  measure: [
    'Thrust of this motor on this battery, in place under the frame. The 1.96 kg figure is the maker\'s.',
    'Spacing of the two propellers on their shafts. It is not published; the CAD assumes 30 mm.',
    'Ball-link play, servo speed and motor spin-up time.',
    'Real mass and centre of mass, then put them back into the simulator.',
  ],
};
