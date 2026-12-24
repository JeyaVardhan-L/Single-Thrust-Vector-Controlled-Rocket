# Side rod: two brushless motors, side-servo pushrod gimbal

The servos stand beside the motor and pull two short upright rods. The most compact gimbal here: short rods, short levers, everything reachable from outside.

[Interactive 3D model](../../web/model.html?m=side) · [All print files (zip)](../../hardware/side/side-files.zip)

![assembled](../../hardware/side/drawings/assembled.svg)

![exploded](../../hardware/side/drawings/exploded.svg)

> A design that passes its CAD checks, not yet built or flown. Mass and performance are computed, not measured.

## Numbers from the CAD

| Quantity | Value |
|---|---|
| Take-off mass (estimate) | 0.736 kg |
| Thrust to weight | 1.64 |
| Height, stance | 560 mm, 346 mm between neighbouring feet |
| Tip-over angle | 27.5° |
| Gimbal range | ±7° per axis, servo travel ±42° |
| Play from the linkage joints | 0.26° |
| Centre of mass above the gimbal pivot | 53.7 mm |
| Motor assembly centre of mass from the pivot | 81.2 mm |
| Propeller clearance over the full tilt range | 12.4 mm |
| Hover time (momentum theory) | about 4 min |

## Printed parts

PETG (feet in TPU), 0.2 mm layers, 4 walls, 40 % infill. The masses assume 70 % of solid.

| File | Part | Qty | Size (mm) | g each |
|---|---|---|---|---|
| [base.stl](../../hardware/side/print/base.stl) | Mounting ring with two servo seats | 1 | 69 × 69 × 66 | 14 |
| [ring.stl](../../hardware/side/print/ring.stl) | Gimbal ring | 1 | 50 × 56 × 10 | 6 |
| [carrier.stl](../../hardware/side/print/carrier.stl) | Motor carrier with two levers | 1 | 68 × 65 × 60 | 16.1 |
| [cage-top.stl](../../hardware/side/print/cage-top.stl) | Cage plate, upper | 1 | 151 × 172 × 10 | 22.7 |
| [cage-bottom.stl](../../hardware/side/print/cage-bottom.stl) | Cage plate, lower | 1 | 151 × 172 × 10 | 22.7 |
| [deck.stl](../../hardware/side/print/deck.stl) | Deck frame | 1 | 126 × 126 × 16 | 46.3 |
| [feet.stl](../../hardware/side/print/feet.stl) | Feet (4), print in TPU | 4 | 26 × 26 × 22 | 3.6 |
| [tie-clamps.stl](../../hardware/side/print/tie-clamps.stl) | Leg tie clamps (4) | 4 | 17 × 17 × 17 | 1.4 |
| [plate-esc.stl](../../hardware/side/print/plate-esc.stl) | Plate 1: ESCs and regulator | 1 | 120 × 120 × 3 | 26.7 |
| [plate-brain.stl](../../hardware/side/print/plate-brain.stl) | Plate 2: ESP32 and IMU | 1 | 120 × 120 × 3 | 28.2 |
| [plate-battery.stl](../../hardware/side/print/plate-battery.stl) | Plate 3: battery, on top | 1 | 120 × 120 × 3 | 27.7 |

## Bought parts

| Part | Qty | Note |
|---|---|---|
| 2212 brushless motor, 2200 KV class | 2 | 16 x 19 mm M3 holes; they turn opposite ways |
| Propeller 6 x 4, one clockwise and one counter-clockwise | 2 | one spare pair is wise |
| ESC, 30 to 40 A | 2 | one per motor |
| LiPo battery, 3S 1300 mAh, 75C or better | 1 | sits on the top plate |
| MG90S metal-gear servo | 2 | check each for play before fitting |
| ESP32 DevKit | 1 | runs firmware/mech |
| MPU-6050 or MPU-9250 IMU breakout | 1 | flat on plate 2, arrow to the front |
| 5 V, 3 A regulator | 1 | servos and ESP32 |
| Carbon tube 8/6 mm | 1.5 m | legs |
| Carbon tube 6/4 mm | 1.5 m | stack rods |
| Carbon tube 5/3 mm | 0.5 m | motor cage |
| 47 kOhm and 10 kOhm resistors | 1 each | battery voltage |
| Bearing 3 x 7 x 3 mm (683ZZ) | 4 | both gimbal axes |
| Steel wire 1.5 mm | 0.3 m | two pushrods |
| M3 screws and nuts | 1 set | four of them are the pivots |

## Wiring

| From | To |
|---|---|
| Battery + / - | switch, both ESC power leads, regulator input |
| Regulator 5 V / GND | ESP32 VIN / GND, both servos red / brown |
| GPIO25 / GPIO14 | upper / lower ESC signal (leave the ESC red 5 V wire unconnected) |
| GPIO26 / GPIO27 | servo A / servo B signal |
| GPIO21 / GPIO22 / 3V3 / GND | IMU SDA / SCL / VCC / GND |
| Battery + through 47 kOhm, 10 kOhm to GND | GPIO34 (battery voltage) |

## Controller code

[firmware/mech](../../firmware/mech), environment `side`. Set your own Wi-Fi password in `include/config.h` first; the motors do not arm on the published one.

```
cd firmware/mech
pio run -e side -t upload
```

Join the network TVC-MECH and open http://192.168.4.1. The servo angles come from a table generated from this CAD.

## Assembly

1. **Print.** Print the parts below and cut the carbon tubes to the lengths in the drawing.
2. **Gimbal.** Press the four bearings into the two rings. Hang the carrier in the inner ring, then the inner ring in the mounting ring, on M3 screws. Each axis must swing freely.
3. **Servos and pushrods.** Screw both servos to their seats and centre them with power. Bend two rods from 1.5 mm steel wire with a Z-bend at each end and hook them from the servo arms (10 mm radius) to the levers.
4. **Motor cage.** Screw the lower motor under the lower plate first: the screws cannot be reached later. Screw the upper motor through the upper plate into the motor carrier, shaft down. Then glue the three cage tubes into both plates.
5. **Deck and legs.** Screw the gimbal to the deck and glue the legs into the deck sockets. Thread a tie clamp up each leg and glue on the feet. Slide the clamps low, set the four ties between them, then push all four up together until the ties seat, and glue.
6. **Stack.** Glue the four rods into the deck. Add plate 1 with the ESCs, plate 2 with the ESP32 and IMU, and plate 3 with the battery strapped on top.
7. **Wire and check.** Leave a slack loop to each motor. Move both axes by hand through 7 degrees: nothing may pull. Propellers stay off.
8. **Propellers.** Fit them only for the thrust stand, after the bench checks.

## Measure before flying

* Thrust of the motor pair on a stand. 1.2 kg is an estimate from a published single-motor test with 20 to 25 % allowed for the lower propeller working in the upper one's wake. Hop only if the measured figure is at least 1.4 times the weight.
* Real mass and balance.
* Play in each servo gear train. It is not part of the CAD play figure.
* Bending of the cage when both motors pull, and vibration at hover throttle.

Then follow the [bench plan](../../docs/bench-test.md) and the [safety rules](../../docs/safety.md). Propellers off until
a step says otherwise.

## What the checks cover

No overlapping parts and no blocked motion over the tilt range, propeller clearance, nothing left unattached, every
print fits a 220 mm bed, balance, tip-over angle, thrust to weight, servo torque and linkage play. They do not cover strength in a
crash, vibration, airflow over the frame or anything a bench has to measure.
