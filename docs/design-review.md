# Design review: can these vehicles be built and flown?

A desk review of every vehicle in this repository, made from the CAD scripts, parts lists and firmware. **Nothing has been
built**, so each finding is from the files (certain), a hand estimate (marked *estimate*) or depends on a part that has
to be measured first.

## Verdicts

| Vehicle | Verdict | Main reason |
|---|---|---|
| RK-1 (main model) | **Do not build as drawn** | The two real motors leave no room for the two propellers |
| V1 | Bench demo only with the listed motors | Thrust-to-weight 1.2 to 1.4 at best, under its own 1.5 rule |
| V2 | Bench demo only with the listed motors | Same motors, heavier: about 1.0 to 1.2 |
| V3 to V6 | Plausible on paper, unproven | Thrust-to-weight 1.6 to 1.8 from estimated mass and a published motor test |
| V7 | Not recommended | The bending neck asks too much of the servos |
| G1 to G4 (bare gimbals) | Good first builds, on a bench | Small, cheap, nothing leaves the table |
| G5 (bare neck gimbal) | Same doubt as V7 | |

## RK-1

### Would stop the build

**1. The motors do not fit between the cage plates.** The plates are 60 mm apart (`scripts/cad/rocket.mjs`, `MOTOR`).
One motor hangs from the upper plate and one stands on the lower, with both propellers between them. A 3110 motor is
about 37 mm across and 27 mm long ([Hobbywing 3110 900KV](https://readymaderc.com/products/details/86678-hobbywing-xrotor-fpv-3110-900kv-motor),
89 g; other makes list 25 to 27 mm). Two of them leave **6 mm for two propeller hubs**. The interference check passes
only because it draws each motor 35 mm across and 18 mm long, and each propeller as a 2 mm disc
(`scripts/cad/assembly.mjs`).

Even as drawn, the propellers are 14 mm apart, 6 % of their diameter. Studies of coaxial pairs find the
[largest losses near 5 %](https://www2.mdpi.com/2226-4310/3/4/32), levelling off above about 25 %. Blades that close can
also touch when they flex.

*Fix:* lower the bottom cage plate by 30 mm or more, lengthen the struts and legs, and draw the real motor and propeller
in the check.

**2. The lower motor hangs on a flexible frame.** The tube holds only the upper plate. The lower motor's thrust travels
out along three printed arms (12 mm by 5 mm, about 85 mm free), up three struts and back in along three more. *Estimate*
at 13 N: it rises about **3 mm in PA-CF or 7 mm in PETG**, towards the upper propeller, and the motor on that spring
resonates near **20 to 30 Hz**, where the IMU and the control loop will feel it.

*Fix:* carry both motors from the tube.

**3. Nothing on the vehicle can tell it where it is.** The simulator's controllers get a position fix good to 2 cm,
50 times a second (`tvcsim/sensors.py`). The parts list has a u-blox M10 GPS, which is metre-level. The bench program
therefore holds attitude only. **The simulated hover and pad landing cannot be done by this hardware.** It needs RTK GPS,
optical flow with a rangefinder, or motion capture.

### Would hurt performance

**4. The mass is understated.** For the stack plates, landing frame, gimbal and cage, the parts list allows 204 g. The
STL files weigh 531 g printed solid, so 290 to 425 g at the 55 to 80 % the parts page expects. The vehicle is likely
**1.15 to 1.28 kg, not 1.06 kg**, and thrust-to-weight 2.1 to 2.3, not 2.5. The note in `hardware/bom/rocket.json` that
printed mass comes from the CAD files is not true of these lines. The simulator uses the lower figure.

**5. Little control authority.** At hover and full gimbal deflection the torque is about 0.1 N m, roughly 6 rad/s².
A centre of mass 5 mm off the axis uses 3.3° of the 6.5° available. A 6 m/s side wind takes about two thirds of it.

**6. The simulator treats the vehicle as one rigid body.** The real motor assembly is about 0.3 kg, roughly 60 mm below
the pivot (the gimbal document says 30 mm, and moving the ESCs cannot balance it). Swinging it first pushes the rest of
the vehicle the opposite way. This is not modelled.

**7. Gear play.** The requirement is under 0.3°. A printed mesh with 0.2 mm of play at the 18 mm sector radius is 0.64°.

### Unknown until measured

* Thrust (26 N is assumed), motor lag and servo lag.
* Ground effect: the lower propeller starts 0.37 diameters above the ground. It is not modelled.
* Strength: only rod buckling has a calculation. Each plate grips each rod with one M3 screw. The landing braces and
  hinges have no load case.
* The pinion has a smooth 4.7 mm bore for a 25-tooth spline. Those are usually about 5 mm; measure the servo first.

## V1 and V2

* The documents estimate 1.2 to 1.4 kg of thrust from two A2212 1000KV motors, against about 1.0 kg (V1) and 1.2 kg
  (V2). Neither meets the 1.5 ratio the V1 guide requires for a hop. The 2216 / 4S upgrade has no thrust figure at all.
* The 4 : 1 outer gear gives fine steps and a quarter of the servo's speed.
* Many large laser-cut and printed parts, for a vehicle that may never leave the bench.

## V3 to V7

Shared by all five:

* The 730 g mass is computed from assumed part weights and 60 % print density. The thrust is
  [someone else's test](https://scottsparkjetblog.blogspot.com/2018/04/field-test-of-22126-2200-kv-motor.html) less an
  assumed coaxial loss.
* At 24 to 28 A per motor, a 1300 mAh pack lasts about **1.5 minutes at full throttle**.
* **Never simulated.** The results in this repository are for RK-1 only.
* Above 15 % throttle the firmware stops correcting the lean from the accelerometer, so the estimate drifts with the gyro.
* The only control link is phone Wi-Fi, and the default passwords are in this public repository. Change them.
* No flight log, and no guard around the upper propeller.

| Build | Specific weakness |
|---|---|
| V3 curved gear | About 0.5° of gear play; tall gears above the gimbal |
| V4 direct drive | Thrust and landing loads go into the servo shafts; servo slop goes straight to the thrust; ±8° uses only about ±80 µs of servo signal |
| V5 side servos | 28 mm rods and ±39° of servo travel: the two axes affect each other, corrected by a table that is only right if the print matches the CAD |
| V6 top levers | Long levers and high servo seats; the same table dependence and rod-end play |
| V7 flexing neck | *Estimate:* bending the 6.4 mm neck to 8° takes 0.25 to 0.4 N m, about 0.8 to 1.4 kg cm from each servo, a large part of an MG90S just to hold. The neck is also compressed by thrust, creeps, and is left out of the interference check |

## What the CAD checks prove

The interference tests show that the *drawn* shapes do not overlap at the tested gimbal angles. They do not check that
the drawn motor is the real one, or strength, stiffness, vibration, play or mass.

## A sensible order

1. Build the [direct-drive gimbal](gimbals/g2/README.md) on a bench. It tests the servos, IMU, code and your printer for
   very little money.
2. Before buying motors, servos or propellers, get their drawings and put the real sizes in the CAD.
3. Weigh the parts and measure thrust on a stand. Update the simulator with the measured numbers.
4. Only then choose: a tethered V4 or V6, or a redesigned RK-1.
