// Words for V3 to V7: assembly steps (viewer + guide) and the guide template used by scripts/gen-mech.mjs.
const FIT = 'Fit the motor under the carrier with four M3 × 6. Propeller off.';
const CENTRE = 'Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the mechanism sits straight.';
const pivots = ['Hang the carrier in the ring on two M3 screws, then the ring in the mounting ring on two M3 screws.', 'Tighten until there is no play but the gimbal still swings under its own weight.'];
const rods = (what) => ['Bend two pushrods from 1.5 mm steel wire with a Z-bend at each end, to the length in the guide.', `Hook each rod from the outer hole of a servo horn to ${what}.`];

export const TEXT = {
  v3: {
    extra: '2 × MG90S servo, 4 × M3 × 10 pivot screws', good: 'Fine steering and no rods to bend.', cost: 'Gear play, and the gears sit tall above the gimbal.',
    steps: [['Print', 'Print all seven parts. Print the sectors and pinions flat with solid infill.'], ['Gimbal', ...pivots], ['Servos', 'Screw servo B into the ring post and servo A into the mounting ring post.', 'Press a pinion on each spline and fit the centre screw.'],
      ['Mesh', 'Slide each servo until a strip of paper just passes between the teeth, then tighten.', 'Move both axes by hand: no tight spot.'], ['Motor', FIT]],
  },
  v4: {
    extra: '2 × MG90S, 2 × M3 × 10 pivot screws', good: 'Fewest parts, no linkage to adjust.', cost: 'Each servo takes the load on its shaft, and steering is only 1 : 1.',
    steps: [['Print', 'Print the yoke, ring, carrier and inner hub.'], ['Servo B', 'Screw servo B into the seat on the ring.', 'Screw the inner hub to its horn, key the hub into the carrier, and fit the pivot screw opposite.'],
      ['Servo A', 'Screw servo A into the yoke arm, shaft toward the middle.', 'Fix its horn to the boss on the ring, and fit the pivot screw through the other arm.'], ['Centre', CENTRE], ['Motor', FIT]],
  },
  v5: {
    extra: '2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws', good: 'Short stiff rods; servos stay low and easy to reach.', cost: 'The two axes affect each other a little (the servo table corrects it).',
    steps: [['Print', 'Print the mounting ring, gimbal ring and carrier.'], ['Gimbal', ...pivots], ['Servos', 'Screw both servos to their posts, shafts pointing outward.', CENTRE], ['Rods', ...rods('the lug on the carrier')], ['Motor', FIT]],
  },
  v6: {
    extra: '2 × MG90S, 2 × pushrod (1.5 mm wire), 4 × M3 × 10 pivot screws', good: 'Long flat rods, nearly independent axes, room around the motor.', cost: 'Tall levers add height and can flex; print them solid.',
    steps: [['Print', 'Print the base (with the servo seats), ring and carrier. Print the carrier with at least 5 walls.'], ['Gimbal', ...pivots], ['Servos', 'Screw both servos to the high seats.', CENTRE], ['Rods', ...rods('the top of a lever')], ['Motor', FIT]],
  },
  v7: {
    extra: '2 × MG90S, 2 × pushrod (1.5 mm wire)', good: 'No bearings or pivot screws; very light.', cost: 'The neck is a wear part and bends sideways under load, so its pivot point is only approximate.',
    steps: [['Print', 'Print the neck in nylon or PETG, solid, standing up. Print the disc and carrier.'], ['Neck', 'Glue the neck top under the disc, centred, and the carrier cap onto the neck bottom. Let it cure fully.'], ['Servos', 'Screw both servos to the seats on the disc.', CENTRE], ['Rods', ...rods('the lug low on the carrier')], ['Motor', FIT]],
  },
};

export function guide(id, info) {
  const V = id.toUpperCase(), t = TEXT[id];
  return `# ${V}: ${info.name}

${info.text} A two-axis thrust-vectoring mechanism for one 28 mm class motor, tilting ±${info.gimbal_limit_deg}° on both axes, clamped to a stand.

[Interactive 3D model](../../web/mech.html?m=${id}) · [All print files (zip)](../../hardware/${id}/${id}-files.zip)

![assembled](../../hardware/${id}/drawings/assembled.svg)

![exploded](../../hardware/${id}/drawings/exploded.svg)

## Why you might build it
- Good: ${t.good}
- Cost: ${t.cost}
- Servo travel for ±${info.gimbal_limit_deg}° of tilt: A ±${info.servo_travel_deg[0]}°, B ±${info.servo_travel_deg[1]}°
${info.links.length ? `- Pushrod length between hole centres: ${info.links.map((L, i) => `${'AB'[i]} ${L.rod.toFixed(1)} mm`).join(', ')}\n` : ''}
## Parts
Printed (PETG, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Size (mm) |
|---|---|---|
${info.printed.map((p) => `| [${p.id}.stl](../../hardware/${id}/print/${p.id}.stl) | ${p.name} | ${p.size_mm.map((v) => v.toFixed(0)).join(' × ')} |`).join('\n')}

Bought: 2212-class motor (28 mm, 16 × 19 mm M3 holes, for example 2200 KV), 5 inch propeller, 30 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S LiPo, 5 V 3 A BEC, ${t.extra}, M3 × 6 motor screws, 47 kΩ and 10 kΩ resistors.

## Assembly
${info.steps.map(([title, ...list], i) => `${i + 1}. **${title}.** ${list.join(' ')}`).join('\n')}

## Wiring
![circuit](../../hardware/${id}/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + / − | switch, ESC power, BEC input |
| BEC 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 | ESC signal (leave the ESC's red 5 V wire unconnected) |
| GPIO26 | servo A signal |
| GPIO27 | servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kΩ, 10 kΩ to GND | GPIO34 (battery voltage) |

## Controller code
[firmware/mech](../../firmware/mech) with environment \`${id}\`:

\`\`\`
cd firmware/mech
pio run -e ${id} -t upload
\`\`\`

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the motor; in stabilise mode the IMU (mounted flat on the fixed part, arrow to +X) tilts it against the lean of the stand. The servo angles come from \`mech_table.h\`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propeller off)
1. Set \`SERVO1_CENTRE_US\` and \`SERVO2_CENTRE_US\` so the motor hangs straight.
2. Move the wheel right: the propeller end must move right. Forward: it must move forward. Flip \`SERVO1_SIGN\` or \`SERVO2_SIGN\` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.
`;
}
