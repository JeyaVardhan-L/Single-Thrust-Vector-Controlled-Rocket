# Which controller goes on the flight computer

**Choice: the cascaded PID** (`tvcsim/control/pid.py`, gains from `results/tuning/PID.json`), together with the shared estimator and roll damper.
It is ported to C in `firmware/lib/tvc_c/`.

## Evidence from Phase 4

All figures below come from the frozen held-out seeds (`results/test/table.md`, `results/test/paired.md`, `results/stress/summary.json`).

| | PID | LQR | PPO |
|---|---|---|---|
| Landed, all 1400 held-out episodes | **1245 (88.9 %)** | 1168 (83.4 %) | 819 (58.5 %) |
| Scenarios where it has the highest success | 7 of 7 (3 shared) | 3 of 7 (shared) | none |
| Worst scenario | push 43 % | push 25 % | push 11.5 % |
| Steady wind at which it drops below 50 % | 8 m/s | 6 m/s | 4 m/s |
| Python time per control step (x86 laptop) | 43.3 µs | 29.4 µs | 40.6 µs (NumPy) |
| Stored numbers | 14 gains and limits | 48 (K is 3 x 16) | 5571 weights (22 KB as float32) |

PID has the highest success, or shares it, in every scenario, so the choice made on revision A stands.

## Limits of the flight computer

The RK-1 flight computer is a Teensy 4.1.
According to the PJRC datasheet it has a 600 MHz Cortex-M7 with a hardware floating-point unit, 1 MB of RAM and 8 MB of flash.
None of the three controllers comes close to those limits:

- The C controller state (`tvc_ctrl`) is 336 bytes, as reported by `tvc_ctrl_size()` on the host build. `tests/test_cport.py` checks that it fits in 1 KiB.
- Even the PPO network would need only 22 KB of weights.

So the flight computer does not decide the choice. The results above do, together with three practical points:

1. **It degrades in a way a person can follow.** Each loop has one physical meaning (position, tilt, rate, altitude). A bad bench result can be traced to a gain. A tilted landing by PPO cannot be traced the same way.
2. **The firmware already uses this structure.** `firmware/rocket/src/main.cpp` runs a tilt PID on the gimbal. A cascaded PID replaces it without changing the shape of the code or the test gates in the bench and stand plans.
3. **Retuning on the real vehicle is cheap.** When measured mass, inertia, servo lag and thrust replace the `assumed` values, the PID gains are rescaled with `tvcsim.tune`. PPO would need a new training run, and LQR would need a new linearisation.

## What this choice does not claim

- The simulator has not been checked against the real vehicle yet. Every parameter labelled `assumed` in `rk1.toml` can move these results.
- The position loop assumes a position fix of about 2 cm at 20 Hz, 100 ms old, (`tvcsim/sensors.py`), which needs the RTK receivers on the parts list and a base station. Neither has been tried, and the driver is not written.
