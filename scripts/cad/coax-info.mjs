// The side-rod and top-lever builds, as the exporter and the website need them.
import * as C from './coax.mjs';
import { check } from './check.mjs';

const buy = [
  ['2212 brushless motor, 2200 KV class', 2, '16 x 19 mm M3 holes; they turn opposite ways'],
  ['Propeller 6 x 4, one clockwise and one counter-clockwise', 2, 'one spare pair is wise'],
  ['ESC, 30 to 40 A', 2, 'one per motor'],
  ['LiPo battery, 3S 1300 mAh, 75C or better', 1, 'sits on the top plate'],
  ['MG90S metal-gear servo', 2, 'check each for play before fitting'],
  ['ESP32 DevKit', 1, 'runs firmware/mech'],
  ['MPU-6050 or MPU-9250 IMU breakout', 1, 'flat on plate 2, arrow to the front'],
  ['5 V, 3 A regulator', 1, 'servos and ESP32'],
  ['Carbon tube 8/6 mm', '1.5 m', 'legs'],
  ['Carbon tube 6/4 mm', '1.5 m', 'stack rods'],
  ['Carbon tube 5/3 mm', '0.5 m', 'motor cage'],
  ['47 kOhm and 10 kOhm resistors', '1 each', 'battery voltage'],
];
const measure = [
  'Thrust of the motor pair on a stand. 1.2 kg is an estimate from a published single-motor test with 20 to 25 % allowed for the lower propeller working in the upper one\'s wake. Hop only if the measured figure is at least 1.4 times the weight.',
  'Real mass and balance.',
  'Play in each servo gear train. It is not part of the CAD play figure.',
  'Bending of the cage when both motors pull, and vibration at hover throttle.',
];
const firmware = (id) => `## Wiring

| From | To |
|---|---|
| Battery + / - | switch, both ESC power leads, regulator input |
| Regulator 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 / GPIO14 | upper / lower ESC signal (leave the ESC red 5 V wire unconnected) |
| GPIO26 / GPIO27 | servo A / servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kOhm, 10 kOhm to GND | GPIO34 (battery voltage) |

## Controller code

[firmware/mech](../../firmware/mech), environment \`${id}\`. Set your own Wi-Fi password in \`include/config.h\` first; the motors do not arm on the published one.

\`\`\`
cd firmware/mech
pio run -e ${id} -t upload
\`\`\`

Join the network TVC-MECH and open http://192.168.4.1. The servo angles come from a table generated from this CAD.
`;

function make(id, o) {
  const model = C.build(id);
  const spec = {
    joined: model.joined, root: 'deck', limit: C.LIMIT, solve: model.solve, horn: (i, deg) => C.horn(model.links[i], deg), rodSolid: C.rodSolid,
    ownMotor: (prop) => (prop === 'prop' ? /^motor$/ : /^motor-lower$/),
    thrustN: C.MOTOR.thrustN, ground: C.GROUND, footR: C.FOOT_R, servo: C.SERVO, energyWh: 1.3 * 11.1, electronicsW: 4, extra: {},
    ...o.play,
  };
  return {
    id, limit: C.LIMIT, links: model.links, parts: () => model.parts, check: (parts, poses) => check(parts, spec, poses),
    servoDeg: (ax, ay) => model.solve(ax, ay).map((q) => q.deg), rot: Object.fromEntries(model.parts.filter((p) => p.rot).map((p) => [p.id, p.rot])),
    buy: [...buy, ...o.buy], measure, extraDoc: firmware(id), ...o.text,
  };
}

const stack = [
  ['Motor cage', 'Screw the lower motor under the lower plate first: the screws cannot be reached later. Screw the upper motor through the upper plate into the motor carrier, shaft down. Then glue the three cage tubes into both plates.', ['cage-top', 'cage-bottom', 'cage-struts', 'motor', 'motor-lower', 'carrier']],
  ['Deck and legs', 'Screw the gimbal to the deck and glue the legs into the deck sockets. Thread a tie clamp up each leg and glue on the feet. Slide the clamps low, set the four ties between them, then push all four up together until the ties seat, and glue.', ['deck', 'base', 'legs', 'feet', 'tie-clamps', 'ties']],
  ['Stack', 'Glue the four rods into the deck. Add plate 1 with the ESCs, plate 2 with the ESP32 and IMU, and plate 3 with the battery strapped on top.', ['rods', 'plate-esc', 'plate-brain', 'plate-battery', 'escs', 'electronics', 'battery']],
  ['Wire and check', 'Leave a slack loop to each motor. Move both axes by hand through 7 degrees: nothing may pull. Propellers stay off.', ['wires']],
  ['Propellers', 'Fit them only for the thrust stand, after the bench checks.', ['prop', 'prop-lower']],
];

const gimbalStep = ['Gimbal', 'Press the four bearings into the two rings. Hang the carrier in the inner ring, then the inner ring in the mounting ring, on M3 screws. Each axis must swing freely.', ['base', 'ring', 'carrier', 'bearings-frame', 'bearings-ring', 'pins-frame', 'pins-ring']];
const rodStep = (arm) => ['Servos and pushrods', `Screw both servos to their seats and centre them with power. Bend two rods from 1.5 mm steel wire with a Z-bend at each end and hook them from the servo arms (${arm} mm radius) to the levers.`, ['servo-a', 'servo-b', 'base', 'carrier']];
const printStep = ['Print', 'Print the parts below and cut the carbon tubes to the lengths in the drawing.', []];
const extraBuy = [['Bearing 3 x 7 x 3 mm (683ZZ)', 4, 'both gimbal axes'], ['Steel wire 1.5 mm', '0.3 m', 'two pushrods'], ['M3 screws and nuts', '1 set', 'four of them are the pivots']];
const pushrodPlay = (leverRadius, arm) => ({ playMm: 0.2, leverRadius, ratio: leverRadius / arm });   // Z-bend in its hole

export const side = make('side', {
  play: pushrodPlay(44.5, 10),
  text: {
    name: 'Side rod', tagline: 'Two brushless motors, side-servo pushrod gimbal',
    text: 'The servos stand beside the motor and pull two short upright rods. The most compact gimbal here: short rods, short levers, everything reachable from outside.',
    steps: [printStep, gimbalStep, rodStep(10), ...stack],
  },
  buy: extraBuy,
});

export const top = make('top', {
  play: pushrodPlay(62, 16),
  text: {
    name: 'Top lever', tagline: 'Two brushless motors, tall-lever pushrod gimbal',
    text: 'Two tall levers above the motor are pulled by flat rods. The longer levers give the least linkage play of the two coaxial builds.',
    steps: [printStep, gimbalStep, rodStep(16), ...stack],
  },
  buy: extraBuy,
});
