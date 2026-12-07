// Words for the five gimbal mechanisms (g1..g5) and the complete builds around them (v3..v7).
const CENTRE = 'Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the gimbal sits straight.';
const pivots = ['Hang the carrier in the ring on two M3 screws, then the ring in the mounting ring on two M3 screws.', 'Tighten until there is no play but the gimbal still swings under its own weight.'];
const rods = (what) => ['Bend two pushrods from 1.5 mm steel wire with a Z-bend at each end, to the length in the guide.', `Hook each rod from the outer hole of a servo horn to ${what}.`];

// key = mechanism in scripts/cad/mech.mjs
export const TEXT = {
  v3: {
    gimbal: 'g1', extra: '2 × MG90S servo, 4 × M3 × 10 pivot screws', good: 'Fine steering and no rods to bend.', cost: 'Gear play, and the gears sit tall above the gimbal.',
    steps: [['Gimbal', ...pivots], ['Servos', 'Screw servo B into the ring post and servo A into the mounting ring post.', 'Press a pinion on each spline and fit the centre screw.'],
      ['Mesh', 'Slide each servo until a strip of paper just passes between the teeth, then tighten.', 'Move both axes by hand: no tight spot.']],
  },
  v4: {
    gimbal: 'g2', extra: '2 × MG90S, 2 × M3 × 10 pivot screws', good: 'Fewest parts, no linkage to adjust.', cost: 'Each servo takes the load on its shaft, and steering is only 1 : 1.',
    steps: [['Inner axis', 'Screw servo B into the seat on the ring.', 'Screw the inner hub to its horn, key the hub into the carrier, and fit the pivot screw opposite.'],
      ['Outer axis', 'Screw servo A into the yoke arm, shaft toward the middle.', 'Fix its horn to the boss on the ring, and fit the pivot screw through the other arm.'], ['Centre', CENTRE]],
  },
  v5: {
    gimbal: 'g3', extra: '2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws', good: 'Short stiff rods; servos stay low and easy to reach.', cost: 'The two axes affect each other a little (the servo table corrects it).',
    steps: [['Gimbal', ...pivots], ['Servos', 'Screw both servos to their posts, shafts pointing outward.', CENTRE], ['Rods', ...rods('the lug on the carrier')]],
  },
  v6: {
    gimbal: 'g4', extra: '2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws', good: 'Long flat rods, nearly independent axes, room around the motors.', cost: 'Tall levers add height and can flex; print them solid.',
    steps: [['Gimbal', ...pivots], ['Servos', 'Screw both servos to the high seats.', CENTRE], ['Rods', ...rods('the top of a lever')]],
  },
  v7: {
    gimbal: 'g5', extra: '2 × MG90S, 2 × pushrod (1.5 mm wire)', good: 'No bearings or pivot screws; very light.', cost: 'The neck is a wear part and bends sideways under load, so its pivot point is only approximate.',
    steps: [['Neck', 'Print the neck in nylon or PETG, solid, standing up.', 'Glue its top under the disc, centred, and the carrier cap onto its bottom. Let it cure fully.'], ['Servos', 'Screw both servos to the seats on the disc.', CENTRE], ['Rods', ...rods('the lug low on the carrier')]],
  },
};

export const gimbalSteps = (key) => [['Print', 'Print the parts listed below.'], ...TEXT[key].steps, ['Motor', 'Fit the motor under the carrier with four M3 × 6. Propeller off.']];
export const vehicleSteps = (key) => [
  ['Print and cut', 'Print the parts listed below. Cut four 8 mm legs, four 6 mm stack rods and three 5 mm cage tubes to the lengths in the drawing.'],
  ...TEXT[key].steps,
  ['Motor unit', 'Bolt the upper cage plate and upper motor to the carrier with the same four M3 screws, shaft down.', 'Glue the three cage tubes into both cage plates, then bolt the lower motor under the lower plate. The two motors must turn in opposite directions.'],
  ['Deck and legs', 'Bolt the gimbal to the deck frame with four M3.', 'Glue the legs into the deck sockets and the feet. Slide on the four guard ring arcs and glue them at one height.'],
  ['Stack', 'Glue the stack rods into the deck, then add plate 1 (ESCs), plate 2 (battery) and plate 3 (ESP32 and IMU, arrow to the front).'],
  ['Wire and check', 'Wire as in the circuit diagram, leaving a loose loop to each motor so the gimbal can swing.', 'Run the bench checks in the guide with both propellers off, then fit the propellers.'],
];

const wiring = (id, dir, coax) => `## Wiring
![circuit](${dir}/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + / − | switch, ${coax ? 'both ESC power leads' : 'ESC power'}, BEC input |
| BEC 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 | ${coax ? 'upper ESC signal' : 'ESC signal'} (leave the ESC's red 5 V wire unconnected) |
${coax ? '| GPIO14 | lower ESC signal |\n' : ''}| GPIO26 | servo A signal |
| GPIO27 | servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kΩ, 10 kΩ to GND | GPIO34 (battery voltage) |

## Controller code
[firmware/mech](${dir.replace(/hardware.*/, 'firmware/mech')}) with environment \`${id}\`:

\`\`\`
cd firmware/mech
pio run -e ${id} -t upload
\`\`\`

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the thrust; in stabilise mode the IMU (flat, arrow to +X) tilts it against the lean. The servo angles come from \`mech_table.h\`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propellers off)
1. Set \`SERVO1_CENTRE_US\` and \`SERVO2_CENTRE_US\` so the motor${coax ? ' unit' : ''} hangs straight.
2. Move the wheel right: the lower end must move right. Forward: it must move forward. Flip \`SERVO1_SIGN\` or \`SERVO2_SIGN\` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.
${coax ? '4. Turn the vehicle by hand about its long axis while armed at low throttle: one motor should speed up against the turn. Flip `YAW_SIGN` if it helps the turn.\n' : ''}`;

const table = (info, dir) => `| File | Part | Qty | Size (mm) |
|---|---|---|---|
${info.printed.map((p) => `| [${p.id}.stl](${dir}/print/${p.id}.stl) | ${p.name} | ${p.qty} | ${p.size_mm.map((v) => v.toFixed(0)).join(' × ')} |`).join('\n')}`;
const steps = (list) => list.map(([title, ...l], i) => `${i + 1}. **${title}.** ${l.join(' ')}`).join('\n');
const travel = (info) => `- Servo travel for ±${info.gimbal_limit_deg}° of tilt: A ±${info.servo_travel_deg[0]}°, B ±${info.servo_travel_deg[1]}°
${info.links.length ? `- Pushrod length between hole centres: ${info.links.map((L, i) => `${'AB'[i]} ${L.rod.toFixed(1)} mm`).join(', ')}\n` : ''}`;

export function gimbalGuide(key, info) {
  const t = TEXT[key], dir = `../../../hardware/gimbals/${info.id}`;
  return `# Gimbal ${info.id.slice(1)}: ${info.name}

${info.text} Two axes, ±${info.gimbal_limit_deg}°. It is the steering heart of the [${key.toUpperCase()} build](../../${key}/README.md).

[Interactive 3D model](../../../web/model.html?m=${info.id}) · [All print files (zip)](${dir}/${info.id}-files.zip)

![assembled](${dir}/drawings/assembled.svg)

![exploded](${dir}/drawings/exploded.svg)

## Why you might build it
- Good: ${t.good}
- Cost: ${t.cost}
${travel(info)}
## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

${table(info, dir)}

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, ${t.extra}, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
${steps(info.steps)}

${wiring(key, dir, false)}`;
}

export function vehicleGuide(key, info) {
  const t = TEXT[key], dir = `../../hardware/${key}`, V = key.toUpperCase();
  return `# ${V}: ${info.name}

A complete vehicle in the RK-1 layout around the [${info.name.toLowerCase()}](../gimbals/${t.gimbal}/README.md): a contra-rotating pair in a caged motor unit under a two-axis gimbal, a deck frame, four carbon legs tied by a guard ring, and three plates on four rods.

[Interactive 3D model](../../web/model.html?m=${key}) · [All print files (zip)](${dir}/${key}-files.zip)

![assembled](${dir}/drawings/assembled.svg)

![exploded](${dir}/drawings/exploded.svg)

## At a glance
- Estimated all-up mass: ${info.mass_g} g
- Good: ${t.good}
- Cost: ${t.cost}
${travel(info)}
## Parts
Printed (PETG, feet in TPU, 0.2 mm layers, 4 walls, 40 % infill):

${table(info, dir)}

Bought: 2 × 2212-class motor (28 mm, 16 × 19 mm M3 holes, for example 2200 KV), 6 × 4 inch propellers (one clockwise, one counter-clockwise), 2 × 40 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S 1300 mAh LiPo rated 75C or more, 5 V 3 A BEC, ${t.extra}, 8 mm carbon tube (legs), 6 mm carbon tube (stack rods), 5 mm carbon tube (cage), M3 screws, epoxy, 47 kΩ and 10 kΩ resistors.

## Assembly
${steps(info.steps)}

## Thrust
A [published bench test](https://scottsparkjetblog.blogspot.com/2018/04/field-test-of-22126-2200-kv-motor.html) of a 2212 2200 KV motor on 3S with a 6 × 4 prop measured 775 to 890 g at 24 to 28 A, depending on the prop. In a coaxial pair the lower prop works in the upper one's wake; allowing 20 to 25 % for that, expect about 1.2 to 1.35 kg from the pair, or ${(1200 / info.mass_g).toFixed(1)} to ${(1350 / info.mass_g).toFixed(1)} times the mass above. Hover is a little over half throttle, so the phone page's starting limit of 50 % keeps the vehicle on the ground: raise it in small steps. 5 inch props are too small for this weight.

Weigh the finished vehicle and measure the pair's thrust on a stand. Hop only when thrust is at least 1.4 × the weight.

${wiring(key, dir, true)}`;
}
