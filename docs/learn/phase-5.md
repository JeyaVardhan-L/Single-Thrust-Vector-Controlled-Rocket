# Phase 5: towards hardware

> Written on revision A. The numbers below are that vehicle's; current results are in [results/test](../../results/test/README.md).

Written for a computer-science student new to control theory.
Phases 2 to 4 compared three controllers in simulation. This phase takes the winner toward the real vehicle:
- pick it from the evidence;
- rewrite it in C as flight code is written;
- prove the C version does what the Python version did;
- wrap it in a safety supervisor;
- write the plan for the first powered tests.

No hardware is run in this phase. Everything is checked on a PC.

## 1. Choosing from evidence (`docs/controller-choice.md`)

The question is not "which controller is best?" but "which one should fly first on this vehicle?".
Three kinds of evidence go in.

- **Held-out success rates.** On the 1400 held-out episodes, the PID landed 88.6 %, LQR 82.8 % and PPO 67.7 % (`results/test/paired.md`).
- **Breaking points.** These show how each controller fails past its training range (`results/stress/summary.json`).
- **Cost on the flight computer.** On a Teensy 4.1 this does not decide anything: even PPO's 5571 weights are 22 KB.

There is one caveat that carries forward. LQR beats the PID when the servo is slow, and the servo lag is an *assumed* number.
So the bench plan measures the servo lag before any powered test.
A choice made in simulation is a hypothesis about the hardware. Write down what would change it.

## 2. Porting Python to C (`firmware/lib/tvc_c/tvc_ctrl.c`)

Flight code is written under rules that make its timing and memory predictable:

| Rule | Why | How it shows up |
|---|---|---|
| No dynamic memory | `malloc` can fail or fragment at run time; a flight cannot retry | All state is one `tvc_ctrl` struct (336 bytes) that the caller allocates statically. `tests/test_cport.py` checks the compiled library imports no allocator. |
| Bounded time | A loop that runs late is a loop that is wrong | No loop depends on data: the Kalman filter is three fixed 3 x 3 updates |
| Single precision | Half the memory of double, and the type the IMU driver and the existing firmware already use | `float` everywhere; `-Wdouble-promotion` turns any accidental `double` into a build error |
| One source of numbers | A gain typed twice will one day differ | `tvc_params.h` is generated from `rk1.toml` and `results/tuning/PID.json`; a test fails if it is stale |

The port follows the Python function by function, and each C block names the function it ports.
That way the two can be read side by side, which is the cheapest review there is.

**Why float is enough here, worked by hand.** A float has about 7 significant digits (machine epsilon 1.19e-7).
The largest amplification in the controller is the rate loop. It turns a rate error into a gimbal angle with gain

```
rate_kp · I / (T · L) = 48 · 0.02082 / (10.41 · 0.0878) ≈ 1.09 rad of gimbal per rad/s
```

So a rounding difference of 1e-6 rad/s in the rate estimate gives about 1e-6 rad of gimbal.
That is about a thousandth of what the servo can resolve (next section).
Rounding grows only where the controller itself amplifies, and here it barely does.

## 3. What "matches" means: a tolerance from the hardware (`tvcsim/sil.py`)

"The C output equals the Python output" is false: float and double round differently.
The useful statement is "they differ by less than the hardware can tell apart". So derive the tolerance from the actuators.

- **Servo.** It takes 10 µs of pulse per servo degree, through a 2:1 gear. So one microsecond moves the gimbal 0.05°, which is 8.7e-4 rad. The tolerance is **1e-4 rad**, about a ninth of one microsecond.
- **ESC.** 12-bit PWM at 400 Hz gives 2500 µs / 4096 = 0.61 µs per count. On the assumed curve `T = 13 N · u²` per motor near hover, `dT/du = 26 u ≈ 16.4 N` at `u = 0.633`. So one count is 16.4 N × 0.00061 ≈ 0.010 N. The tolerance is **1e-3 N**.

Then measure. Over 70 held-out episodes, at every control step, the worst gimbal difference was 9.7e-5 rad, inside 1e-4 but close to it.
The worst thrust difference was 8.1e-5 N (`results/sil/README.md`).
The episode with the gimbal maximum is a push that tips the vehicle over. Large, fast errors are where the rate gain amplifies rounding the most.

## 4. Two kinds of check: recorded inputs and closed loop

1. **Recorded inputs.**
   - Run the Python episode and record every IMU sample and position fix it gave the estimator.
   - Feed the same samples to C and compare the commands step by step.
   - This isolates the code: both see identical inputs, so any difference is the port's.
2. **Closed loop (software in the loop).**
   - The C code is the estimator and controller of whole simulated flights.
   - Tiny differences now feed back through the physics, and they can grow. A flight near a failure limit could land on the other side.
   - So compare *outcomes*. All 1400 held-out episodes had the same outcome as the Python PID.

Recorded inputs tell you the code is right. Closed loop tells you that "right within tolerance" is good enough for the flight.

## 5. The safety supervisor (`firmware/lib/tvc_c/tvc_safety.c`)

It is a four-state machine: SAFE, ARMED, FLIGHT and ABORT. Its design follows from one rule: **motors off is the default**.

- Only FLIGHT passes the controller's command through. Every other state outputs zero thrust and a centred gimbal.
- The mode values are an enum with SAFE = 0, so a zeroed struct is safe before any code runs.
- An unknown mode value, which would mean corrupted memory, goes to ABORT.
- **Arming** needs every condition at once, held for 0.5 s:
  - the arm switch seen *off* since power-up, so a switch left on cannot arm the vehicle at boot;
  - the pin out, a link, no faults, under 10° of tilt, and the launch request off.
- **Faults latch.** A fault in ARMED or FLIGHT goes to ABORT, which stays until the arm switch is turned off. A fault that clears by itself must not let the motors restart by themselves.
- **Faults detected:**
  - stale, out-of-range (NaN or at full scale) or frozen IMU data. Real sensor noise practically never repeats six channels bit for bit 50 times in a row; a dead bus does.
  - a stale position fix, or link loss;
  - a slow loop (watchdog);
  - a tilt over 35° in flight;
  - a non-finite command.
- Time is a free-running 32-bit microsecond counter that wraps every 71 minutes. Every age is computed as `(uint32_t)(now - then)`, which is correct across the wrap. A test runs through one.

A hover vehicle that aborts falls from a metre or two. That is accepted on purpose: a vehicle that keeps flying on bad data can fly anywhere.
The price of a supervisor is **false trips**, aborts in flights that would have been fine. So measure them.
In the loop on the 1400 held-out episodes, the supervisor cut the motors 96 times, always for tilt, and never in an episode the controller would have landed.

## 6. Frames: a cyclic permutation is a rotation (`tvc_board.c`)

The IMU is mounted with its own axes. The firmware's convention is FRD with x along the nose; the controller uses z along the nose.
The mapping `sim = (frd_y, frd_z, frd_x)` is a permutation matrix

```
P = [[0 1 0],
     [0 0 1],
     [1 0 0]]       det P = +1
```

A determinant of +1 means it is a proper rotation, so cross products survive: `P(a × b) = Pa × Pb`.
A swap of just two axes would have determinant −1, a mirror. With a mirror, every rotation would read backwards, and the controller would push the wrong way.
`tvc_board_tests.c` checks the cross-product identity numerically, and stage 1 of `docs/bench-test.md` checks the signs by hand.

## 7. Testing code for a board you do not have

The bench program (`firmware/rk1-c/src/main.cpp`) builds for the Teensy with PlatformIO, but there is no board to run it on.
What can still be checked without one:

- **Run it on a simulated board.** `firmware/test/bench_sim.cpp` defines the Arduino calls declared in `firmware/test/stubs/`:
  a clock, a radio sending CRSF frames, an IMU answering on SPI, switches, servos and ESCs.
  It found faults that type-checking could not, such as frames stamped later than the supervisor's clock, which read as a lost link.
- **Static checks on the source.**
  - Only `writeOutputs` touches the servos and ESCs.
  - It is called only with the all-off command or the supervisor's output.
  - The all-off command is written before anything else in `setup()` (`tests/test_firmware.py`).
- **Keep logic out of the board file.** Everything with a decision in it lives in plain C and is tested on the host. That covers the frames, pulse widths, thrust curve and supervisor.

None of this replaces stage 1 of the bench plan. It only makes surprises there less likely.

## Map: idea to file

| Idea | File |
|---|---|
| Controller choice and its caveats | `docs/controller-choice.md` |
| C port of estimator and PID; tethered mode | `firmware/lib/tvc_c/tvc_ctrl.c` |
| Parameters generated from the config | `tvcsim/cport.py` → `firmware/lib/tvc_c/tvc_params.h` |
| Python binding, closed-loop runner | `tvcsim/cport.py` (`CLoop`, `run_episode_c`) |
| Tolerance, recorded-input and closed-loop checks | `tvcsim/sil.py`, `results/sil/` |
| Safety supervisor | `firmware/lib/tvc_c/tvc_safety.c`, `firmware/test/tvc_c_tests.c`, `tests/test_safety.py` |
| Frames, pulses, thrust curve, boot attitude | `firmware/lib/tvc_c/tvc_board.c`, `firmware/test/tvc_board_tests.c` |
| Bench program | `firmware/rk1-c/src/main.cpp`, `tests/test_firmware.py` |
| Bench plan | `docs/bench-test.md` |

## Three questions you are likely to be asked

1. **"How do you know your C port is correct?"**
   - Two checks. First, feed it the inputs recorded from the reference implementation and compare every output. Second, run it in closed loop and compare outcomes.
   - The tolerance comes from the actuator resolution, not from the differences measured.
   - Say what the margin was, including when it was small: 9.7e-5 against 1e-4 rad.
2. **"What happens if the IMU freezes mid-flight?"**
   - The supervisor sees identical samples for 0.1 s, or no samples for over 10 ms. Either is a latched fault.
   - It goes to ABORT, with zero thrust and the gimbal centred.
   - That loses the vehicle from a low hover, which is preferred to flying blind.
   - Then name the gap: if the *program itself* hangs, the supervisor hangs with it. That is what the hardware watchdog is for: the chip resets if the loop stops for 100 ms (`firmware/lib/tvc_hal/watchdog.h`). It is tested on the simulated board only.
3. **"Why single precision?"**
   - It uses half the memory of double, it is what the IMU driver and the existing firmware already use, and the controller does not amplify rounding much.
   - Back it with the worked bound: a rate-loop gain of about 1.09, so a rounding error of 1e-6 gives about 1e-6 rad of gimbal, against a servo resolution of 8.7e-4 rad.
   - Then the measurement: the worst case over 70 episodes was within tolerance.
