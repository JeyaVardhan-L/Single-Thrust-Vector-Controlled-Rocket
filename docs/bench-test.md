# Bench test plan for the C flight code

This is the plan for taking the C controller (`firmware/lib/tvc_c`) and its bench program (`firmware/rk1-c`) from the simulator onto RK-1.
It goes in three stages, and each stage gives more of the system power:

| Stage | What is live | What is physically disconnected |
|---|---|---|
| 1. Electronics only | Teensy, IMU, receiver | Servo power, both motors, the 3S pack |
| 2. Servos only | Teensy, IMU, receiver, servos | Both motors, the 3S pack |
| 3. Restrained, low thrust | Everything, with thrust capped below the vehicle's weight | Nothing; the vehicle is strapped to the stand |

Do not start a stage until the one before it has passed. Repeat a stage after any change to the wiring, the C code or the gains.
This plan sits beside [safety](safety.md), the gimbal calibration below and [the test stand](test-stand.md).
Where they ask for more, follow them.

## Before stage 1: on the computer

1. Run `uv run pytest` and `npm run test:firmware`. Every test must pass.
2. Build the bench program **without uploading**: `pip install platformio`, then `cd firmware/rk1-c && pio run`.
   It built without errors on 2026-12-24 (about 52 kB of code), and has never run on a board.
   If `pio run` fails, fix it and rerun the tests before going on.
3. Read `TVC_THRUST_LIMIT_N` in `firmware/rk1-c/src/main.cpp`. It must be **5.0 N**, below the hover thrust of 10.9 N.
4. Write the git commit, `TVC_THRUST_LIMIT_N` and the date in the test log.

**Known gaps. Read these before you power anything:**

- **The hardware watchdog has never run on a board.** The program resets the chip if the control loop stops for 100 ms
  (`firmware/lib/tvc_hal/watchdog.h`). That a reset stops the motors depends on the ESCs cutting out when their pulses stop.
  Step 1.12 checks the reset; step 3.1a checks the ESCs. Until both pass, the radio arm switch and the arming loop are the only protection.
- **Thrust curve is assumed.** It uses `T = 9.6 N × throttle²` per motor (`tvc_board_default_config`). Replace it with Gate B data before stage 3.
- **Stick axis directions are not verified.** The two tilt sticks have not been checked against the gimbal axes. Check them in stage 2.
- **Gimbal sign.** A positive command in this program gives a *negative* torque (docs/conventions.md), the opposite of `firmware/rocket`.
  Set `tvc_servo_map.sign` from the physical test in steps 2.1 and 2.2. Never copy `GimbalMap.sign` from the other program.
- **Remove-before-flight pin.** It blocks arming. Re-inserting it in `FLIGHT` does not stop the motors: use the arm switch.
  A broken pin wire reads the same as a removed pin.
- **No position fix.** The bench program flies attitude only (`tvc_control_attitude`). The attitude estimate is the integrated gyro after the boot calibration, so it drifts. Keep every powered run under 60 s and restart the board between runs, which recalibrates it.

## Stage 1: electronics only (propulsion and servos disconnected)

**Set-up.**
- Props off.
- Motor phase leads unplugged from both ESCs.
- 3S pack not connected, and the arming loop out.
- Servo BEC unplugged.
- Power the Teensy from USB.
- Put a logic analyser or oscilloscope on the two ESC pins (2 and 5) and the two servo pins (3 and 4).
- Watch the serial console at 115200 baud. Opening the serial port is fine at this stage, with nothing able to move.

| # | Step | Pass |
|---|---|---|
| 1.1 | Upload. Keep the vehicle still and upright for the calibration (2 s after boot). Power up once while gently rocking it: it must keep retrying until it is still. | Console prints `SAFE`. ESC pins show 1000 µs pulses at 400 Hz from the first pulse. Servo pins show 1500 µs. |
| 1.2 | Lay the vehicle on its side, then upright again. | The tilt reading follows, about 90° then about 0°. |
| 1.3 | Tilt the nose 10° towards each of the four sides, one at a time. Write down the sign of each axis. | The tilt reading changes by about 10°. Each axis sign matches docs/conventions.md (body z along the nose, world z up). |
| 1.4 | Power up with the radio arm switch already on. Then again with the radio off, its switch on, and turn the radio on after the board has booted. | It stays `SAFE`: it will not arm until the switch has been seen off. |
| 1.5 | Arm with the RBF pin in. Then with the throttle stick up. Then tilted 15°. | Each time it stays `SAFE`. |
| 1.6 | RBF out, throttle down, upright. Arm switch on and hold. | `ARMED` after 0.5 s. ESC pins stay at 1000 µs. |
| 1.7 | Throttle stick above 5 %. | `FLIGHT`. ESC pulses rise with the stick, up to the 5 N cap. |
| 1.8 | Arm switch off. | `SAFE` in the same 10 ms period, and ESC pins back to 1000 µs (within 1 µs). |
| 1.9 | In `FLIGHT`, switch the radio off. | `ABORT` within 0.3 s with the `link` fault (0x10). ESC at 1000 µs, servos at 1500 µs. Stays `ABORT` until the arm switch is turned off. |
| 1.10 | In `FLIGHT`, tilt the vehicle by hand past 35°. | `ABORT` with the `tilt` fault (0x40). ESC at 1000 µs. |
| 1.11 | Stay in `FLIGHT` for 60 s and read `worst_period_us` on the console (the longest time between two control periods since boot). | Under 20 000 µs, so the `loop` fault (0x20) never trips. Record the value; at 100 Hz it should be close to 10 000. |
| 1.12 | Upload the test image (`pio run -e hangtest -t upload`), go to `FLIGHT` and send `h` on the console. Then upload the normal image again. | The pulses on all four pins stop within about 0.1 s and the board restarts. The console shows `RESTARTED-BY-WATCHDOG`. It stays `SAFE` until the arm switch has been turned off and on. |

## Stage 2: servos only (motors still disconnected)

**Set-up.**
- As stage 1, with the servo BEC connected through its fuse.
- Motor leads still unplugged, 3S pack still not connected.
- Do the full [gimbal calibration](#gimbal-calibration-gate-a) first, using `tvc_servo_map` in `tvc_board_default_config`: `center_us`, `trim_deg`, `sign` and `axis`.
- Wear eye protection. Keep fingers out of the gimbal: the servos can trap them.

| # | Step | Pass |
|---|---|---|
| 2.1 | Gate A steps 1 to 4: centre, direction, gain, backlash. | Gate A pass criteria. Commit the servo map. |
| 2.2 | **Sign test in closed loop.** In `FLIGHT` (throttle just above 5 %, motors disconnected), tilt the nose by hand about 5° towards each side. | The gimbal swings so that thrust would push the nose back upright, on both axes. This is the most important check in the plan. A wrong sign here makes the vehicle flip in stage 3. |
| 2.3 | Push each tilt stick to one side. | The gimbal moves so that thrust would tilt the vehicle the way the stick points. Fix the order or sign in `main.cpp` if not. |
| 2.4 | **Measure the servo lag** (Gate A step 5). Use 3° steps, 10 repeats, IMU or high-speed video. | Record the 90 % time and the time constant, and put them in `tvcsim/config/rk1.toml` as `measured`. Rerun `python -m tvcsim.evaluate` and `python -m tvcsim.stress`. Check the PID's success at the measured slowdown in the new `results/stress/summary.json`. If the PID is below 50 % there, read the slow-servo part of `docs/controller-choice.md` again before stage 3. |
| 2.5 | Steps 1.8 to 1.10 again with servos powered. | Each abort also centres the gimbal (1500 µs). |
| 2.6 | 60 s circle sweep (Gate A step 6) and the brown-out test (step 7). | Servos under 50 °C. No Teensy reset. |

## Stage 3: restrained, low thrust

**Set-up.** This is the Gate B stand: anchored plate, two independent straps rated at least 60 N, polycarbonate shield, 3 m clear zone, with the roles and checklist of [the test stand procedure](test-stand.md).
The vehicle is strapped down, so it cannot leave the plate even at full thrust.
`TVC_THRUST_LIMIT_N` stays at 5 N, under half the vehicle's weight, so the straps are never what holds it down.
A tethered free-attitude test (Gate D tilting rig) comes after this plan, not in it.

**Safety for every run.**

- **Eye protection** for everyone on site, and hearing protection near the props.
- **Distance.** Everyone not running the test is at least 5 m away, behind the shield. No one stands in the plane of the props.
- **Kill switch.** The operator holds the radio and keeps a thumb on the arm switch for the whole run. The arming loop is the second, physical kill: inserted last, pulled first.
- **Batteries.**
  - 3S pack inspected and at least 12.0 V before the run.
  - Stop at 3.5 V per cell under load.
  - First power-up of any new wiring goes through a current-limited supply or a smoke stopper.
  - The charging bag, the extinguisher and a bucket of sand are within reach.
  - Never charge on the bench.
- **Never touch the vehicle with the arming loop in,** even with the throttle at zero.

| # | Step | Pass |
|---|---|---|
| 3.1 | Dry run of the whole stage with the props off (stand procedure §7). | Everyone knows their call. Time it. |
| 3.1a | **Props still off.** Load the test image (`hangtest`), arm, hold the throttle at 10 %, and send `h` from the laptop, outside the zone. Then load the normal image again. | Both motors stop within 1 s. If either keeps spinning, set up the ESC's signal-loss failsafe and repeat before any prop goes on. |
| 3.2 | Props on. Pre-test checklist read aloud. Insert the arming loop, arm, and hold the throttle at 10 % for 10 s. | Spins up and stays steady. The gimbal holds centre within 0.5°. |
| 3.3 | Throttle steps of 20 %, 40 %, 60 %, 80 % and 100 % of the 5 N cap, 5 s each, back to zero. | Load cell thrust is close to the command; record it. Both motors give similar thrust. The gimbal stays steady, with no buzzing or limit cycling. |
| 3.4 | At 60 %, tap the tilt stick to 3° for 2 s, on each axis. | The gimbal moves the expected way and returns when released. |
| 3.5 | At 60 %, arm switch off. | Motors stop within 0.5 s. |
| 3.6 | At 60 %, radio off. | Motors stop within 0.3 s (link timeout 250 ms). |
| 3.7 | Fit the thrust curve from 3.3 and put it into `thrust_curve`. Rerun the tests. | Committed with the date and the load cell data in `docs/test-logs/`. |

**Stop immediately and make the vehicle safe for any of these:**

- Abnormal noise, vibration or smell.
- A prop touching anything.
- Smoke.
- A strap or the stand moving.
- Anyone entering the zone.
- The gimbal oscillating or moving against the expected direction.
- Any `ABORT` you did not cause.
- Cell voltage under 3.5 V.
- Any doubt.

**Making the vehicle safe means:** throttle zero, arm switch off, wait for the props to stop, then pull the arming loop.
Afterwards, find the cause before the next run, write it in the test log, and repeat the stage from its first step.

## After the plan

Each stage produces measured numbers: loop timing, servo lag and gain, and the thrust curve.
They go into `tvcsim/config/rk1.toml` with the label `measured`. Rerun the benchmark and stress test with them before raising the thrust cap or moving to the tilting rig (Gate D).

## Gimbal calibration (Gate A)

Propellers off, motor leads unplugged from the ESCs, servo regulator fused.

1. **Centre.** Command 0°. Set the motor vertical with a square or a phone angle app; note the centre and trim of each axis.
2. **Direction.** Command +3° on each axis and record which way the lower end of the motor moves. Set the servo signs to match [conventions](conventions.md).
3. **Gain.** Command −6, −3, 0, +3, +6° and fit measured against commanded. Expect a slope of 1.0 ± 0.05.
4. **Play.** Rock between +1° and −1° and measure the dead band at the motor. It must be under 0.3°.
5. **Step response.** 3° step, ten repeats, video or IMU log. 90 % of the step within 60 ms.
6. **Sweep.** Circle at ±5° for 60 s. Servos under 50 °C, nothing loosens.
7. **Brown-out.** Hold one axis by hand for 2 s; the flight computer must not reset.
8. **Mass and balance.** Weigh the vehicle and find its centre of mass; put both into `tvcsim/config/rk1.toml`.
