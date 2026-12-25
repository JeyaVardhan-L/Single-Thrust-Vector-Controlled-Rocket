# RK-1: contra-rotating thrust-vector hopper

One concentric-shaft motor with two contra-rotating propellers in a two-axis gimbal, pushrod driven, under a carbon stack with the battery, flight computer and two RTK GNSS antennas.

[Interactive 3D model](../../web/model.html?m=rk1) · [All print files (zip)](../../hardware/rk1/rk1-files.zip)

![assembled](../../hardware/rk1/drawings/assembled.svg)

![exploded](../../hardware/rk1/drawings/exploded.svg)

> A design that passes its CAD checks, not yet built or flown. Mass and performance are computed, not measured.

## Numbers from the CAD

| Quantity | Value |
|---|---|
| Take-off mass (estimate) | 1.114 kg |
| Thrust to weight | 1.76 |
| Height, stance | 648 mm, 371 mm between neighbouring feet |
| Tip-over angle | 27.8° |
| Gimbal range | ±7° per axis, servo travel ±17.6° |
| Play from the linkage joints | 0.12° |
| Centre of mass above the gimbal pivot | 77.5 mm |
| Motor assembly centre of mass from the pivot | 6.4 mm |
| Propeller clearance over the full tilt range | 12.7 mm |
| Hover time (momentum theory) | about 6 min |

## Printed parts

PETG (feet in TPU), 0.2 mm layers, 4 walls, 40 % infill. The masses assume 70 % of solid.

| File | Part | Qty | Size (mm) | g each |
|---|---|---|---|---|
| [frame.stl](../../hardware/rk1/print/frame.stl) | Gimbal frame with servo seats | 1 | 147 × 147 × 22 | 93.7 |
| [ring.stl](../../hardware/rk1/print/ring.stl) | Gimbal ring | 1 | 66 × 75 × 10 | 10.1 |
| [carrier.stl](../../hardware/rk1/print/carrier.stl) | Motor carrier with two ball-link levers | 1 | 76 × 76 × 52 | 15.4 |
| [servo-clamps.stl](../../hardware/rk1/print/servo-clamps.stl) | Servo clamps (2) | 2 | 10 × 20 × 32 | 1.5 |
| [plate-power.stl](../../hardware/rk1/print/plate-power.stl) | Plate 1: ESCs and regulator | 1 | 108 × 108 × 7 | 20.9 |
| [plate-battery.stl](../../hardware/rk1/print/plate-battery.stl) | Plate 2: battery, brace anchors and flow-sensor tie | 1 | 113 × 113 × 9 | 21.7 |
| [plate-avionics.stl](../../hardware/rk1/print/plate-avionics.stl) | Plate 3: flight computer | 1 | 108 × 108 × 7 | 20.5 |
| [plate-nav.stl](../../hardware/rk1/print/plate-nav.stl) | Plate 4: navigation and radio | 1 | 108 × 108 × 7 | 21.1 |
| [plate-top.stl](../../hardware/rk1/print/plate-top.stl) | Top plate with antenna arms | 1 | 216 × 108 × 7 | 29.6 |
| [knees.stl](../../hardware/rk1/print/knees.stl) | Knee joints (4) | 4 | 27 × 27 × 34 | 4.8 |
| [feet.stl](../../hardware/rk1/print/feet.stl) | Feet (4), print in TPU | 4 | 28 × 28 × 26 | 5.1 |

## Bought parts

| Part | Qty | Note |
|---|---|---|
| Himax CR2816-1100 contra-rotating motor, with its 10x5E and 9x7R propellers | 1 | two ESC channels; bolts on a 43 mm circle |
| ESC, 30 A, 3S | 2 | the maker asks for at least 25 A each |
| LiPo battery, 3S 2200 mAh, 60C or better, XT60 | 1 | motor peak is about 40 A |
| KST X10 Mini servo with its arm | 2 | set the arm hole at 20 mm radius |
| Teensy 4.1 | 1 | flight computer |
| ICM-42688-P IMU breakout | 1 | mounted on the thrust axis |
| RTK GNSS receiver (u-blox ZED-X20P, RTK at 20 Hz) with antenna | 2 | one for position, the pair for heading; needs a base station |
| Optical flow and rangefinder module | 1 | for flying where GNSS cannot |
| ExpressLRS receiver | 1 | control link and kill switch |
| Voltage regulator, 8.4 V, 5 A | 1 | servos |
| Carbon tube 8/6 mm | 3 m | rods, outriggers, legs |
| Carbon tube 5/3 mm | 1 m | braces |
| Bearing 3 x 7 x 3 mm (683ZZ) | 4 | both gimbal axes |
| Steel dowel pin 3 x 12 mm | 4 | both gimbal axes |
| Ball-link pushrod, M2 | 2 | 36.5 mm between ball centres |
| M3 screws, nuts and heat-set inserts | 1 set | clamps and motor mount |
| M2 x 8 screws | 4 | servo clamps |

## Assembly

1. **Print and cut.** Print the parts below. Cut four rods, four outriggers, four legs and four braces to length; the drawing shows each.
2. **Gimbal.** Press the bearings into the ring and frame. Hang the motor carrier in the ring on two steel pins, then the ring in the frame. Each axis must swing freely with no rattle.
3. **Servos and pushrods.** Set each servo on its ledge and clamp it with two M2 screws. Centre them with power, fit the arms level, then set each pushrod length so the motor hangs straight.
4. **Legs.** Push the outriggers into the frame and clamp them. Fit the knees, legs and feet. Leave the braces for the next step.
5. **Stack.** Slide the rods into the frame, then the five plates at the heights in the drawing, clamping each. Slide each brace in from the outside of its knee to the battery plate and glue it: they set the stance.
6. **Electronics.** Mount the ESCs and regulator, the flight computer with the IMU on the axis, the receivers, antennas, light ring and the downward sensor. Do not connect the battery.
7. **Wire and check.** Wire with slack loops at the gimbal. Move both axes by hand through 7 degrees: nothing may pull. Weigh it and check the balance.
8. **Motor last.** Bolt the motor to the carrier. Propellers go on only for the thrust stand, after every check in the bench plan.

## Measure before flying

* Thrust of this motor on this battery, in place under the frame. The 1.96 kg figure is the maker's.
* Spacing of the two propellers on their shafts. It is not published; the CAD assumes 30 mm.
* Ball-link play, servo speed and motor spin-up time.
* Real mass and centre of mass, then put them back into the simulator.

Then follow the [bench plan](../../docs/bench-test.md) and the [safety rules](../../docs/safety.md). Propellers off until
a step says otherwise.

## What the checks cover

No overlapping parts and no blocked motion over the tilt range, propeller clearance, nothing left unattached, every
print fits a 220 mm bed, balance, tip-over angle, thrust to weight, servo torque and linkage play. They do not cover strength in a
crash, vibration, airflow over the frame or anything a bench has to measure.
