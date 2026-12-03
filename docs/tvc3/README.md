# V1: finned coaxial study

*An earlier study. The current build is [V2](../v2/README.md).*

A rocket-shaped, thrust-vectored vehicle: nose cone, 130 mm body, four swept fins that are also the landing legs, and two counter-rotating motors steered together on a two-axis gimbal.

3D view and files: [web/tvc.html?v=1](../../web/tvc.html?v=1) · everything in one zip: [tvc3-files.zip](../../hardware/tvc3/tvc3-files.zip).

## 1. What makes the two-motor mechanics buildable

* **Back to back, on two separate plates.** Each motor bolts to its own flat printed plate with screws reached from the plate's other face. The two plates then clamp a square cradle between them with four long screws. No shaft-through-shaft, no tube to thread motors into.
* **No gears, no linkages.** One servo horn is one pivot of each axis; a bearing is the other.
* **The pivot is midway between the props**, so the swinging unit is balanced and the servos hold very little.
* **Torque and gyroscopic forces cancel** because the props turn opposite ways. No anti-spin vanes.
* **Egg-crate frame.** Four fins slide inward onto the gimbal deck and three round formers at the same time. The notches hold everything square.

## 2. Parts to buy

| Part | Qty | Notes |
|---|---|---|
| A2212 1000KV motor (the ones you have) | 2 | check: Ø28 x 30 mm, 3.17 mm shaft, M3 holes on a 16 x 19 mm cross |
| Propeller 10 x 4.5 | 1 CW + 1 CCW | sold as a "1045 pair". Not two of the same |
| ESC 30 A | 2 | |
| Servo MG996R class, metal gear | 2 | 40.7 x 19.7 x 42.9 mm, about 55 g. Chosen for its strong output shaft: it carries part of the thrust |
| 623ZZ bearing (3 x 10 x 4) | 2 | |
| LiPo 3S 1500 mAh, 35C or more | 1 | at most 74 x 36 x 28 mm |
| 5 to 6 V BEC, 5 A | 1 | MG996R can pull over 2 A each when stalled |
| ESP32 DevKit, MPU-9250 or MPU-6050 | 1 + 1 | |
| 3 mm birch plywood (preferred) or 3 mm acrylic | | fins and formers |
| 5 mm birch plywood (preferred) | | gimbal deck |
| Thin PET sheet or card, 0.3 mm | | body skin |

**About your 5 mm acrylic.** It can cut every part, but the vehicle then weighs about 150 g more and the thrust margin is gone, and acrylic cracks on a hard landing. Use plywood if the workshop has it. Change `D.finT` and `D.deckT` in [`scripts/cad/tvc3.mjs`](../../scripts/cad/tvc3.mjs) to your measured thickness and run `npm run tvc3`.

## 3. The numbers

| Quantity | Value |
|---|---|
| Height, footprint | 605 mm, about 380 mm |
| All-up mass (plywood) | about 1.0 kg. Weigh it |
| Static thrust, coaxial A2212 1000KV + 1045 on 3S | about 1.2 to 1.4 kg. This is an estimate: **measure it** |
| Thrust to weight | about 1.2 to 1.4 |
| Gimbal range | ±8° each axis |
| Prop clearance at full tilt | 10 mm or more to the body, deck zone and fins (checked in CAD) |
| Flight gains to start | Kp 0.35, Kd 0.11, Ki 0.05 |

**Gate before any flight:** measured thrust must be at least **1.3 x the measured weight**. The estimate sits right at that line, so this is the first thing to test, with the motors, props, ESCs and battery on a bench rig before you cut the whole frame. If it falls short, do not fly: reduce mass (smaller battery, lighter skin) or move to larger motors.

## 4. Cut and print

| Laser file (`hardware/tvc3/laser/`) | Qty | Thickness |
|---|---|---|
| `fin-leg` | 4 (cut a spare) | 3 mm |
| `gimbal-deck` | 1 | 5 mm |
| `former-lower`, `former-battery`, `former-top` | 1 each | 3 mm |
| `skin-panel` | 4 | 0.3 mm card or PET (knife or laser; do not laser PVC) |

The laser bed must take 455 x 135 mm for a fin and 250 x 250 mm for the deck. With plywood, run the grain along the fin's height.

| Print (`hardware/tvc3/print/`) | Qty | Settings |
|---|---|---|
| `motor-plate` | 2 | PETG, solid |
| `cradle` | 1 | PETG, 5 walls, 60 % |
| `gimbal-ring` | 1 | PETG, 5 walls, 60 % |
| `servo-bracket`, `bearing-post` | 1 each | PETG, 5 walls, 50 % |
| `nose-cone` | 1 | PLA, 2 walls, no infill |

Print the motor plate, cradle and ring first and try your motors and servos in them before cutting the frame. Servo clones differ by a millimetre.

## 5. Hardware

| Item | Qty | Where |
|---|---|---|
| M3 x 8 | 8 | motors to plates (4 each). Screw ends must not touch the windings |
| M3 x 40 + nylock | 4 | plate, cradle, plate |
| M3 x 16 into the print | 2 | gimbal pivots through the bearings |
| M3 x 10 self-tapping | 12 | servos to bracket and ring (4 each), horns (4) |
| M3 x 14 + nylock | 8 | servo bracket and bearing post to the deck |
| M3 x 8 self-tapping | 4 | nose cone to the top former |
| 5-minute epoxy, zip ties | | frame joints |

## 6. Assemble

1. Bolt one motor to each plate. Wires leave toward the cradle's side windows.
2. Clamp plate, cradle, plate with the four M3 x 40. One motor points up, one down.
3. Push a bearing into the ring and one into the post.
4. Screw servo 2 into the ring, centre it (1500 µs), screw its horn to the cradle, join them, fit the second pivot screw. ±8° with no binding.
5. Screw servo 1 into its bracket, bolt bracket and post onto the deck, hang the ring between them (horn on one side, pivot screw on the other).
6. Stand the deck and the three formers at 132, 265, 350 and 452 mm (stack of books or a jig). Slide the four fins inward until every notch seats. Check square from above, then epoxy every joint with a small fillet. Lace each deck joint with a zip tie through the two holes.
7. Fit the lower prop (blows down) and the upper prop (also blows down) with opposite rotation. Reach the upper nut between the fins.
8. ESCs on the deck spokes, battery on the middle former, ESP32 and IMU on the battery former's underside, IMU flat, X arrow to FRONT. Leave loose loops in the motor wires.
9. Wrap the four skin panels between the fins. Screw on the nose.

## 7. Wiring, firmware and checks

Pins as TVC-1, plus the **lower ESC on GPIO14** (upper on GPIO25). See [`firmware/tvc3/include/config.h`](../../firmware/tvc3/include/config.h).

```bash
cd firmware/tvc3
pio run -t upload       # change WIFI_PASS first
```

Join `TVC3`, open `http://192.168.4.1/`. Do every check in the [V0 guide, section 7](../tvc1/README.md#7-firmware-phone-and-bench-checks) (B1 to B6), propellers off for B1 to B4. Then:

| Check | Do | Must see |
|---|---|---|
| C1 | Props off. Low throttle | the motors turn in opposite directions; swap two wires of one motor if not |
| C2 | Props on, strapped to a scale behind a shield | both push the air down; thrust at least 1.3 x weight |
| C3 | Hung on a swivel, low throttle, flight mode | spin stops. If it speeds up, set `YAW_SIGN = -1` |

First flights: tethered from above and below, exactly as in the V0 guide.

## 8. Limits

* No design is fail-proof, and this one has not been proven in flight.
* The thrust margin is small for a 1 kg vehicle. The gate in section 3 decides.
* Coaxial props lose some efficiency to each other.
* Pivot loads go partly through the servo shafts: check them for play after every hard landing.
