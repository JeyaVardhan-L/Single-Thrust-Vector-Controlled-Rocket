# V4: Direct-drive yoke

A complete vehicle in the RK-1 layout around the [direct-drive yoke](../gimbals/g2/README.md): a contra-rotating pair in a caged motor unit under a two-axis gimbal, a deck frame, four carbon legs tied by a guard ring, and three plates on four rods.

[Interactive 3D model](../../web/model.html?m=v4) · [All print files (zip)](../../hardware/v4/v4-files.zip)

![assembled](../../hardware/v4/drawings/assembled.svg)

![exploded](../../hardware/v4/drawings/exploded.svg)

## At a glance
- Estimated all-up mass: 740 g
- Good: Fewest parts, no linkage to adjust.
- Cost: Each servo takes the load on its shaft, and steering is only 1 : 1.
- Servo travel for ±8° of tilt: A ±8°, B ±8°

## Parts
Printed (PETG, feet in TPU, 0.2 mm layers, 4 walls, 40 % infill):

| File | Part | Qty | Size (mm) |
|---|---|---|---|
| [base.stl](../../hardware/v4/print/base.stl) | Hanging yoke | 1 | 40 × 84 × 68 |
| [ring.stl](../../hardware/v4/print/ring.stl) | Gimbal ring + inner servo seat | 1 | 63 × 53 × 38 |
| [carrier.stl](../../hardware/v4/print/carrier.stl) | Motor carrier | 1 | 37 × 34 × 52 |
| [hub-b.stl](../../hardware/v4/print/hub-b.stl) | Inner drive hub | 1 | 5 × 7 × 7 |
| [deck.stl](../../hardware/v4/print/deck.stl) | Deck frame | 1 | 126 × 126 × 11 |
| [feet.stl](../../hardware/v4/print/feet.stl) | Feet (4) | 4 | 22 × 22 × 22 |
| [guard.stl](../../hardware/v4/print/guard.stl) | Guard ring, four arcs | 4 | 56 × 237 × 12 |
| [plate-esc.stl](../../hardware/v4/print/plate-esc.stl) | Plate 1: two ESCs and BEC | 1 | 120 × 120 × 3 |
| [plate-battery.stl](../../hardware/v4/print/plate-battery.stl) | Plate 2: battery | 1 | 120 × 120 × 3 |
| [plate-brain.stl](../../hardware/v4/print/plate-brain.stl) | Plate 3: ESP32 and IMU | 1 | 120 × 120 × 3 |
| [cage-top.stl](../../hardware/v4/print/cage-top.stl) | Cage plate, upper | 1 | 150 × 171 × 4 |
| [cage-bottom.stl](../../hardware/v4/print/cage-bottom.stl) | Cage plate, lower | 1 | 150 × 171 × 4 |

Bought: 2 × 2212-class motor (28 mm, 16 × 19 mm M3 holes, for example 2200 KV), 6 × 4 inch propellers (one clockwise, one counter-clockwise), 2 × 40 A ESC, ESP32 DevKit, MPU-6050 or MPU-9250, 3S 1300 mAh LiPo rated 75C or more, 5 V 3 A BEC, 2 × MG90S, 2 × M3 × 10 pivot screws, 8 mm carbon tube (legs), 6 mm carbon tube (stack rods), 5 mm carbon tube (cage), M3 screws, epoxy, 47 kΩ and 10 kΩ resistors.

## Assembly
1. **Print and cut.** Print the parts listed below. Cut four 8 mm legs, four 6 mm stack rods and three 5 mm cage tubes to the lengths in the drawing.
2. **Inner axis.** Screw servo B into the seat on the ring. Screw the inner hub to its horn, key the hub into the carrier, and fit the pivot screw opposite.
3. **Outer axis.** Screw servo A into the yoke arm, shaft toward the middle. Fix its horn to the boss on the ring, and fit the pivot screw through the other arm.
4. **Centre.** Power the ESP32 and both servos, leave the wheel centred, and fit the horns so the gimbal sits straight.
5. **Motor unit.** Bolt the upper cage plate and upper motor to the carrier with the same four M3 screws, shaft down. Glue the three cage tubes into both cage plates, then bolt the lower motor under the lower plate. The two motors must turn in opposite directions.
6. **Deck and legs.** Bolt the gimbal to the deck frame with four M3. Glue the legs into the deck sockets and the feet. Slide on the four guard ring arcs and glue them at one height.
7. **Stack.** Glue the stack rods into the deck, then add plate 1 (ESCs), plate 2 (battery) and plate 3 (ESP32 and IMU, arrow to the front).
8. **Wire and check.** Wire as in the circuit diagram, leaving a loose loop to each motor so the gimbal can swing. Run the bench checks in the guide with both propellers off, then fit the propellers.

## Thrust
A [published bench test](https://scottsparkjetblog.blogspot.com/2018/04/field-test-of-22126-2200-kv-motor.html) of a 2212 2200 KV motor on 3S with a 6 × 4 prop measured 775 to 890 g at 24 to 28 A, depending on the prop. In a coaxial pair the lower prop works in the upper one's wake; allowing 20 to 25 % for that, expect about 1.2 to 1.35 kg from the pair, or 1.6 to 1.8 times the mass above. Hover is a little over half throttle, so the phone page's starting limit of 50 % keeps the vehicle on the ground: raise it in small steps. 5 inch props are too small for this weight.

Weigh the finished vehicle and measure the pair's thrust on a stand. Hop only when thrust is at least 1.4 × the weight.

## Wiring
![circuit](../../hardware/v4/drawings/circuit.svg)

| From | To |
|---|---|
| Battery + / − | switch, both ESC power leads, BEC input |
| BEC 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 | upper ESC signal (leave the ESC's red 5 V wire unconnected) |
| GPIO14 | lower ESC signal |
| GPIO26 | servo A signal |
| GPIO27 | servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kΩ, 10 kΩ to GND | GPIO34 (battery voltage) |

## Controller code
[firmware/mech](../../firmware/mech) with environment `v4`:

```
cd firmware/mech
pio run -e v4 -t upload
```

Join the Wi-Fi network TVC-MECH and open http://192.168.4.1. In direct mode the wheel tilts the thrust; in stabilise mode the IMU (flat, arrow to +X) tilts it against the lean. The servo angles come from `mech_table.h`, generated from this CAD, so the linkage geometry is already corrected.

## Bench checks (propellers off)
1. Set `SERVO1_CENTRE_US` and `SERVO2_CENTRE_US` so the motor unit hangs straight.
2. Move the wheel right: the lower end must move right. Forward: it must move forward. Flip `SERVO1_SIGN` or `SERVO2_SIGN` if not.
3. Sweep to the corners: no binding, no buzzing, no wire pulled tight.
4. Turn the vehicle by hand about its long axis while armed at low throttle: one motor should speed up against the turn. Flip `YAW_SIGN` if it helps the turn.
