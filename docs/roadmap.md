# Roadmap

Where the project stands: the designs pass their CAD checks, the controllers are tested in simulation, and nothing has
been built. Each phase ends with a measurement that either opens the next one or sends a change back into the CAD.

## Next, before buying anything
Pushes are where the design is weakest: above about 1.9 N nothing lands. Try, on tuning seeds, a controller that uses
the gimbal limit explicitly (model predictive control), and measure how much recovery the airframe could give at best.
**Exit:** either a better push result, or a written reason why 6.5° of gimbal and this thrust margin cannot do more.

## Phase 6: parts and drawings
Get dimensioned drawings of the motor, servos, ESCs, battery and receivers. Correct the CAD envelopes, rerun the checks.
**Exit:** every bought part in the CAD matches its drawing.

## Phase 7: gimbal on the bench
Print one gimbal (the side-rod one is the cheapest). Calibrate it with the steps in the [bench plan](bench-test.md):
play, step response, sweep, brown-out.
**Exit:** play under 0.3°, 90 % of a 3° step within 60 ms, measured values put into `rk1.toml`.

## Phase 8: electronics and flight code on hardware
Run the C program on the Teensy with motors unplugged: timing, sensor signs, failsafes, watchdog. Write the GNSS,
flow and range drivers, which do not exist yet.
**Exit:** bench stages 1 and 2 pass.

## Phase 9: thrust stand
Model the stand in CAD, then measure thrust, motor lag, vibration and current ([test stand](test-stand.md)).
**Exit:** thrust at least 1.5 times the measured weight. If not, change motor or battery before anything else.

## Phase 10: simulator catches up
Put measured mass, inertia, lags and thrust curve into the simulator. Add the gimbal's own reaction, ground effect and
the real sensor rates. Retune and rerun the frozen benchmark.
**Exit:** bench recordings and simulated responses agree within a stated tolerance.

## Phase 11: tethered flight
The [flight test plan](flight-test.md), rows F1 to F4.
**Exit:** ten nominal tethered flights.

## Phase 12: free hover and landing
Rows F5 and F6, then the pad landing the simulator flies.

## Later
Aim higher than the current controllers: model-based or robust control for the push case, where every controller is
weakest today, and a learned policy with a larger training budget, compared under the same protocol.
