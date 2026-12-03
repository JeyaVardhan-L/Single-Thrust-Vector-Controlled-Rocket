# V0: single-motor study

*An earlier study. The current build is [V2](../v2/README.md).*

The build to do first: **one brushless motor, one 10 inch propeller, two servos that tilt the motor directly** (no gears, no linkages), four legs laser-cut from 5 mm acrylic, and eight small printed designs. Flown tethered, from a phone over Wi-Fi, with an IMU holding it level.

3D view and downloads: [web/tvc.html](../../web/tvc.html?v=0) · everything in one zip: [tvc1-files.zip](../../hardware/tvc1/tvc1-files.zip).

## 1. Which motor, prop and servos

| Part | Use this | Why |
|---|---|---|
| Motor | your **A2212 1000KV** | swings a 10 inch prop on 3S: the most thrust per watt of the two |
| Not this | A2212 2200KV | limited to about 6 inch props; less thrust and more current. Keep it as a spare for other projects |
| Propeller | **10 x 4.5 (1045)** with the prop adapter that fits a 3.17 mm shaft | the usual pairing for this motor on 3S |
| ESC | 30 A, 2S to 3S | the motor draws about 12 A |
| Servos | **2 x MG90S**, metal gear (about 13 g, 1.8 kg·cm) | the pivots pass through the motor's centre, so the holding torque is small |
| Battery | 3S 1000 mAh, 25C or more, about 85 g, at most 72 x 36 x 19 mm | mass matters more than flight time |
| Servo power | 5 V, 3 A BEC | never feed the servos from the ESP32 board |
| Controller | **ESP32 DevKit** (WROOM-32) | two cores, built-in Wi-Fi; preferred over the Pico W here |
| IMU | MPU-9250 or MPU-6050 module | same registers for what is used. Needed for flight |
| Bearings | 2 x **623ZZ** (3 x 10 x 4) | second support of each gimbal axis |
| Rods | 4 x **Ø3 carbon rod, cut to 223 mm** | brace the feet. Steel rod works but adds about 40 g |

**Check your motor is an A2212** (about 28 mm diameter, 30 mm long, 3.17 mm shaft, M3 holes on a 16 x 19 mm cross). If it is not, measure it and change `D.motor` in [`scripts/cad/tvc1.mjs`](../../scripts/cad/tvc1.mjs).

## 2. Measure before you cut or print

Seller listings for these parts disagree, and none of them is a manufacturer's drawing. Measure yours; every value is one line in `D` at the top of `tvc1.mjs`, then run `npm run tvc1`.

| Item | Value designed for | Tolerance built in |
|---|---|---|
| Acrylic thickness | 5.0 mm | 0.1 mm in slots. **Sheets sold as 5 mm are often 4.6 to 5.3: measure** |
| Motor | Ø27.9 x 30 mm | 1.2 mm radial clearance; screw holes slotted |
| MG90S body | 22.8 x 12.2 x 28.5 mm; tabs 32.6 mm, holes 27.8 mm apart | 0.35 mm; horns screwed with their own holes |
| ESP32, ESC, BEC, battery | held with zip ties and straps | any size close to the table above |

Print the motor cup and gimbal ring first and dry-fit motor, servos and bearings before cutting acrylic.

## 3. The numbers

| Quantity | Value | How |
|---|---|---|
| All-up mass | about **590 g** (limit 610 g) | acrylic 211 g, printed about 110 g, electronics, motor, battery about 260 g, rods and screws |
| Static thrust, A2212 1000KV + 1045, 3S | about 750 to 850 g | typical figures only: **measure it** |
| Thrust to weight | about 1.3 to 1.4 | the margin is small; keep the vehicle light |
| Centre of gravity | about 170 mm above the ground, **27 mm above the gimbal** | mass-weighted heights |
| Control torque at 8° | 5.9 N x 0.027 m x sin 8° = 0.022 N·m | |
| Moment of inertia (pitch) | about 0.0035 kg·m² | estimate |
| Angular acceleration available | about 6 rad/s² (360°/s²) | gentle but enough for a tethered hover |
| Plant gain | 45 s⁻² (rad/s² per rad of gimbal) | T·h / I; gains Kp 0.6, Kd 0.18 |
| Leg stress at a 10 N landing load per foot | about 5 MPa | cast acrylic breaks near 90 MPa, less at notches or after a hard hit |
| Prop clearance at full tilt | at least 10 mm to the deck and legs | checked in the CAD at nine gimbal poses |

**The gate:** before any flight, weigh the vehicle and measure thrust on a kitchen scale (section 7, B5). Thrust must be at least **1.3 times the weight**. If it is not, do not fly: cut the two decks from 3 mm acrylic (saves about 55 g, set the deck thickness accordingly), use a lighter battery, or a motor with more thrust.

## 4. Make the parts

### Laser cutter (5 mm cast acrylic)

| File in `hardware/tvc1/laser/` | Qty | Size (mm) | Mass each |
|---|---|---|---|
| `leg-pillar.dxf` / `.svg`: pillar and landing leg in one piece | 4 | 76 x 269 | 19 g |
| `deck-gimbal.dxf` / `.svg` | 1 | 168 x 168 | 78 g |
| `deck-top.dxf` / `.svg` | 1 | 152 x 152 | 57 g |

Units are millimetres, all lines are cut lines. Check one dimension on screen before cutting. Use **cast** acrylic if there is a choice, do not tighten screws hard on it, and do not use thread-locker on acrylic (it cracks it). Cut one spare leg. Thick plywood or glass-fibre sheet of the same thickness is tougher, if you can get it.

### 3D printer

| File in `hardware/tvc1/print/` | Qty | Settings |
|---|---|---|
| `motor-cup.stl` | 1 | PETG, 5 walls, 60 % |
| `gimbal-ring.stl` | 1 | PETG, 5 walls, 60 % |
| `servo-bracket.stl` | 1 | PETG, 5 walls, 50 % |
| `bearing-post.stl` | 1 | PETG, 5 walls, 50 % |
| `pillar-bracket.stl` | 8 | PETG, 4 walls, 30 % |
| `foot.stl` | 4 | PETG or TPU, 3 walls |
| `vane-a.stl` **or** `vane-b.stl` | 4 of one | PLA or PETG, solid. They cancel the prop's twisting torque; pick the hand on the tether (section 7, B7) |

The STL files are already in print orientation. Use supports where your slicer asks (servo windows and bores). PLA softens in a hot car and near a hot motor: use PETG for the cup.

### Hardware

| Item | Qty | Where |
|---|---|---|
| M3 x 14 + nylock nut | 24 | pillar brackets to decks (16), servo bracket and bearing post to deck (8) |
| M3 x 16 + nylock nut | 12 | pillar brackets through the legs (8), vanes (4) |
| M3 x 16, screwed into the print | 2 | gimbal pivots, through the 623ZZ bearings |
| M3 x 8 | 4 | motor to cup. Check the screw ends do not touch the windings |
| M2 x 8 self-tapping | 8 | servo ears (4), servo horns (4) |
| Zip ties, 2 battery straps, M3 washers | | ESC, BEC, ESP32, IMU, battery; washers as shims |

## 5. Assemble

1. **Gimbal.** Bolt the motor under the floor of the cup (wires out of a side window). Push one 623ZZ into the ring from inside. Screw servo 2 into the ring from outside.
2. Power servo 2 from a servo tester or the firmware so it sits at centre (1500 µs). Screw a double-arm horn to the cup face, put the cup in the ring, push the horn onto the spline and fit the horn screw. Put the M3 x 16 through the ring and bearing into the cup. Add washers if the cup rubs. It must swing ±8° with no binding.
3. Push the second bearing into the bearing post. Screw servo 1 into the servo bracket, centre it, and screw its horn to the ring's other face.
4. **Gimbal deck.** Bolt the bracket and the post **under** the deck (screw slots let you line them up), with the ring between them. Fit the horn to servo 1 and the second pivot screw. Both axes level at 1500 µs.
5. **Legs.** Drop each leg's tab into a corner slot of the gimbal deck; its shoulder rests on the deck. Put a pillar bracket on the deck around the leg and bolt it (two screws down, one through the leg). Do all four.
6. **Top deck.** Sit it on four brackets fixed to the upper ends of the legs (hole near the top of each leg) and bolt.
7. Push the feet on, fit the four 223 mm rods between neighbouring feet, check the legs are square, then put a drop of CA glue in each socket.
8. Clamp the four vanes on the legs at the lower hole, all the same hand.
9. **Electronics.** ESP32 and IMU under the top deck (IMU flat, face up, **X arrow toward the front**, near the centre line). ESC and BEC on the gimbal deck beside the windows. Battery on top with two straps. Leave a loose loop in every wire that crosses the gimbal.
10. Mark one leg pair **FRONT**: the side opposite servo 1's bracket is arbitrary, but front must match the IMU arrow. Servo 1 swings front/back, servo 2 left/right.
11. Balance: hang the vehicle by the two ends of the servo-1 axis and shift the battery until it hangs upright in both directions.

## 6. Wiring

| ESP32 pin | Connects to |
|---|---|
| GPIO25 | ESC signal |
| GPIO26 | servo 1 signal (front/back) |
| GPIO27 | servo 2 signal (left/right) |
| GPIO21 / GPIO22 | IMU SDA / SCL (IMU VCC to 3V3, GND to GND) |
| GPIO34 | battery divider midpoint (47 k to pack +, 10 k to ground) |
| VIN, GND | 5 V from the BEC |

Pack to ESC and BEC in parallel. Servos powered from the BEC, signal wires only to the ESP32, all grounds joined. If the ESC has its own BEC, leave its red wire unconnected. Do not plug in USB with the battery connected.

## 7. Firmware, phone and bench checks

```bash
cd firmware/tvc1
pio run -t upload          # change WIFI_PASS in include/config.h first
```

Join the `TVC1` network and open `http://192.168.4.1/`. Keep the vehicle **still and level for a second at power-up** (the gyro zeroes itself).

Two modes, switchable only while disarmed:

* **Bench**: the wheel tilts the gimbal directly. For setting up and for the thrust test. The vehicle **cannot be flown** like this: a rocket with thrust below its centre of gravity falls over faster than a person can correct.
* **Flight**: the IMU holds it level; the wheel asks for up to 4° of lean. Arming is refused without the IMU, and the motor stops beyond 30° of lean, on Kill, and (ramping down) when the phone link is lost.

| Check | Do | Must see |
|---|---|---|
| B1 | **Propeller off.** Open the page, bench mode | link, battery voltage, `imu` working |
| B2 | Wheel forward | the bottom of the motor swings toward FRONT. If not: `SERVO1_SIGN = -1` |
| B3 | Wheel right | the bottom of the motor swings RIGHT. If not: `SERVO2_SIGN = -1`. Trim the centres so the motor is square at rest |
| B4 | Flight mode. Tip the top of the vehicle to the right by hand | the lean reading says R positive and the **bottom of the motor swings LEFT**. Tip to the front: it swings to the BACK. **If either is wrong, do not fly** |
| B5 | Bench mode, prop on. Vehicle strapped to a board on a kitchen scale, behind a shield. Raise the throttle in steps | scale drop = thrust. It must reach 1.3 x the vehicle's weight; motor and ESC warm, not hot |
| B6 | Kill, and turn the phone's Wi-Fi off while at low throttle | motor stops |
| B7 | Flight mode, hung from a swivel on a string, low throttle | if it spins, move to the other vane hand or bend the angle by sliding fewer vanes; slow drift is acceptable |

## 8. First flights

Tether from above (a line through a high point, taken up by a second person) and from below so it cannot travel more than half a metre. Eye protection, no one within 5 m, soft ground. Raise the throttle limit from 50 % one step at a time. First goal: light on the feet. Second: 2 seconds at 20 cm.

If it oscillates quickly, lower `kp` and `kd` by a third in [`tvc1_mode.h`](../../firmware/lib/tvc_core/tvc1_mode.h). If it drifts off slowly and does not come back, raise `kp` a little. Change one thing at a time.

## 9. Limits of this design

* No design is fail-proof. Acrylic cracks on hard landings: cut spares.
* The thrust margin is small. Weight added anywhere comes straight out of it.
* Yaw is only trimmed by the fixed vanes; it is not controlled. The wheel directions are the vehicle's own front and right, so watch which way it faces.
* Phone Wi-Fi is not a long-range radio link.
* The single-motor layout and gains are a starting point for tuning, not a proven airframe.

## Reference

[fdiwth/tvc-drone](https://github.com/fdiwth/tvc-drone) (GPL-3.0) is a more advanced vehicle with two counter-rotating motors on a gimbal, geared MG90S servos, a custom STM32 board and LoRa. TVC-1 takes from it the MG90S-class gimbal and the idea of a long body on rods; no files or code are copied.
