# Design review: revision B

A desk review of the three builds. **Nothing has been built**, so every finding comes from the files, a hand estimate
(marked *estimate*) or waits for a measurement.

## Faults found in revision A, and what changed

| Fault | Fix in revision B |
|---|---|
| RK-1: two real motors left no room for the two propellers | One contra-rotating motor; the propeller discs are solids in the checks |
| RK-1: the lower motor hung on a flexible printed frame (*estimate* 3 to 7 mm of bend) | No second motor frame at all |
| RK-1: no sensor could give the position the simulator assumed | Two RTK receivers and a downward flow and range sensor on the parts list; the simulator now assumes 20 Hz and 100 ms of delay, not 50 Hz and 20 ms |
| RK-1: mass understated by 100 to 200 g | Mass is summed from the CAD parts |
| RK-1: gear play over the 0.3° limit | Ball-link pushrods, no gears |
| Older builds: leg-ring arcs too big for a print bed | Four straight carbon tubes in printed clamps |
| Older builds: thin cage arms flexed | Arms 10 mm deep |
| V4 direct drive: servos cannot hold the hanging motor pair | Dropped |
| Interference checks skipped horns, floating parts and real envelopes | One checker for every build: overlaps over the tilt range, propeller clearance, floating parts, print size, balance, tip-over, thrust, servo torque, linkage play |

A second pass asked of each part "can this actually be assembled?", which the checker cannot ask. It found four more:

| Fault | Fix |
|---|---|
| RK-1: nothing held the servos in their seats | Printed clamp on each, two M2 screws |
| RK-1: braces could not be inserted between two blind sockets | The knee socket is open to the outside |
| RK-1: the frame-axis pins could not be pushed in from outside | The pin hole runs through the frame |
| Side rod and top lever: the leg ties overlapped the legs | Shortened, with an assembly order that works |

## A fault the CAD checks could not find

The first benchmark of revision B was much worse than revision A: PID landed 76.5 % of held-out flights against
88.6 %. The cause was mostly in the software: a slower, delayed position fix that the estimator did not allow for.
With that fixed and a 20 Hz receiver, PID lands 88.9 %. Pushes remain weaker than on revision A
([results](../results/test/README.md)).

## A weakness the stress analysis found

The two arms the pushrods pull on would have reached 42 MPa with a jammed servo, above the strength of printed PETG
across its layers. They now have a web under them and reach 10 MPa ([analysis](../results/structure/README.md)).

## What limits push recovery

RK-1 never lands after a 2 N push in simulation. The limit is the airframe, mainly how easily it spins against what the
gimbal can do. Moving the battery to the top would survive it ([study](../results/push_study/README.md)). The vehicle
has not been changed.

## One requirement got lower

Revision A asked for thrust at least 2.0 times the weight. RK-1 has **1.76** on the maker's thrust figure, and the check
now requires 1.5. That is enough to hover and land, not to climb hard. A lighter battery or a stronger motor would
restore the margin; until then, treat this as a hover vehicle.

## What is still open

### RK-1
* **Thrust is the maker's figure** (19.2 N). If the stand shows less than 16.4 N, it must not fly.
* **About half the mass is assumed** (battery, ESCs, antennas, wiring). Weigh and update.
* The spacing of the two propellers is not published; the CAD uses 30 mm.
* Control authority is modest: about 5 rad/s² at full gimbal. A side wind or an off-axis mass uses much of it.
* The gimbal parts have a [stress calculation](../results/structure/README.md), not a test. Knees, legs, braces and
  tubes have none, and nothing has a vibration analysis.
* The simulator treats the vehicle as one rigid body and ignores ground effect and prop wash.

### Side-rod and top-lever builds
* **Never simulated.** The results in this repository are for RK-1 only.
* Thrust of the motor pair (1.2 kg) is an estimate; thrust-to-weight is about 1.6.
* The motor pair hangs about 80 mm below the pivot, so the servos work harder and the body reacts when they move.
* Servo torque margin is thin (4 to 5 times the worst static case). MG90S gears have play of their own.
* A 1300 mAh pack gives a few minutes of hover.
* The only control link is phone Wi-Fi, and the default password is in this public repository. Change it.

## What the CAD checks prove

That the drawn parts do not collide or float, fit a print bed, and that the figures derived from the drawing meet the
stated limits. They do not prove that the drawing matches the bought parts, or anything about strength, vibration,
heat or airflow. "No faults" can only be claimed after a bench has had its say.

## Order of work

1. Get drawings of the motor, servos and ESCs and confirm the CAD envelopes.
2. Print the gimbal of one build and calibrate it on the bench.
3. Weigh the parts and measure thrust. Update the simulator.
4. Only then fly, tethered first.
