# Evaluation protocol (frozen)

This protocol was written and committed before any learned controller existed. Every controller (PID, LQR and,
later, PPO) is scored with it unchanged. If it ever has to change, every controller is rerun and the change and
its reason are recorded at the bottom of this file.

Code: `tvcsim/episode.py` (one episode and the success test), `tvcsim/scenarios.py` (cases),
`tvcsim/evaluate.py` (seeds, statistics, table). Frames and signs: `docs/conventions.md`.

## Task

RK-1's thrust-to-weight is 1.76 (`uv run python -m tvcsim.feasibility`), so the task is free flight: hover, hold
position, descend and land.

| Time | Reference for the CoM |
|---|---|
| 0 to 5 s | hold at (0, 0, 1.11) m |
| from 5 s | descend at 0.25 m/s (with that velocity as feed-forward) to 5 cm below the landed CoM height |

An episode ends at the first ground contact (touchdown), when the tilt passes 60° (crash), or at 14 s.
The episode starts in the air at the hold point at hover thrust, with the estimator initialised to the true
position, velocity and attitude (as if it had been tracking before the episode). Its gyro-bias estimate starts at zero.

## What every controller gets

- The same estimates from `tvcsim/estimator.py`, never the true state: position, velocity, attitude quaternion and
  bias-corrected body rate.
- The reference position and velocity.
- The nominal vehicle parameters (`tvcsim/config/rk1.toml`), even when the scenario changes the real vehicle.
- A 100 Hz control rate. Outputs: two gimbal angle commands (limited to ±6.5° each) and a total thrust command
  (0 to 19.2 N). Gimbal and motor lags, rate limits and trim error act after the command.
- The same roll damper: differential thrust = −2.0 N per rad/s of estimated roll rate.

Rates: physics 1 kHz (RK4), IMU and estimator 500 Hz, position fix 20 Hz, 100 ms old.

## Scenarios

Each episode draws its case from its seed (`tvcsim/scenarios.py`). Every case starts from a slightly imperfect
hover: tilt 0 to 2°, body rates and velocities up to ±0.1, and a gimbal trim error of ±0.3° per axis.

| Scenario | What changes (uniform ranges) | Why this range |
|---|---|---|
| `nominal` | nothing else | baseline |
| `initial_tilt` | tilt 10 to 30°, rates ±0.5 rad/s | a hard gust or a bad release; 30° is the success limit |
| `push` | 0.5 to 3 N for 0.1 s, horizontal, random direction, applied 0.3 m above the CoM | starts a turn at 0.7 to 4.3 rad/s; the gimbal brakes at ≈ 5 rad/s² at hover, so the top of the range cannot be stopped within 30° at hover thrust |
| `wind` | steady 1 to 6 m/s from a random direction, gusts with std 0.5 to 1.5 m/s and 1 s correlation (vertical gusts 0.3×) | a breezy day; 6 m/s needs ≈ 4° of the 6.5° gimbal just to cancel the drag torque |
| `sensor_noise` | IMU and position noise × 3 to 10, gyro bias up to × 3 the datasheet | prop vibration on a soft mount |
| `slow_servo` | servo time constant × 2 to 5, rate limit × 0.25 to 0.6 | a weaker or worn servo |
| `mass_error` | mass ± 20 %, CoM height ± 20 mm, lateral inertia ± 25 % | a different battery or payload. Mass is constant within an episode (electric) and varies between episodes |

## Success

An episode succeeds when all of these hold:

1. No ground contact before 5 s.
2. Tilt stays below 30° for the whole flight.
3. Touchdown happens before 14 s.
4. At touchdown: descent speed ≤ 0.6 m/s, horizontal speed ≤ 0.4 m/s, tilt ≤ 10°, and the CoM is within 0.5 m
   (horizontally) of the target.

The first failed condition is recorded as the failure reason.

## Metrics (true state, not estimates)

| Metric | Definition |
|---|---|
| Success rate | successes / episodes, with a 95 % Wilson score interval |
| Hold tilt RMS | RMS of the tilt (angle of the nose from vertical) over 0 to 5 s, in degrees |
| Hold position RMS | RMS of the 3D distance from the reference over 0 to 5 s, in m |
| Recovery time | time from the disturbance (0 s, or the push time 1.5 s) until tilt < 3° and position error < 0.15 m for the rest of the hold; reported with the fraction of episodes that recover |
| Landing error | horizontal distance of the CoM from the target at touchdown, in m |
| Touchdown speed | descent speed at touchdown, in m/s |
| Control effort | RMS of the gimbal command (deg) and RMS of the thrust command minus hover thrust (N) |
| Saturation time | fraction of control steps with a gimbal command at its limit or thrust at 0 or 19.2 N |

Tables report the median of each metric over the episodes in a cell (touchdown metrics over episodes that touched
down). `results/<split>/episodes.csv` has every episode for other statistics.

## Seeds

| Split | Seeds | Use |
|---|---|---|
| Tuning | 0 to 99 | Any tuning or training. `tvcsim/tune.py` searches on 0 to 39 and leaves 40 to 99 to check the result |
| Held-out test | 100000 to 100199 | Final tables only. Never used to choose gains, weights, rewards or checkpoints |

Each controller runs all 200 test seeds of every scenario (1400 episodes per controller). A (scenario, seed) pair is
the same physical case for every controller, so comparisons are paired.

## Tuning rules

- Tune only on tuning seeds. PID and LQR get the same search (coordinate search over multipliers, two passes,
  `tvcsim/tune.py`). The learned controller is trained on tuning seeds or on its own random draws, never on test seeds.
- Thresholds, scenario ranges and metrics in this file do not change to favour any controller.

## Reproduce

```bash
uv run python -m tvcsim.tune --controller PID     # writes results/tuning/PID.json (about 20 min on 10 cores)
uv run python -m tvcsim.tune --controller LQR
uv run python -m tvcsim.evaluate --split test     # writes results/test/{table.md,episodes.csv,*.png}
```

## Changes

- Revision B vehicle (one contra-rotating motor, pushrod gimbal). Every controller is rerun on it. The vehicle
  figures come from the new CAD. Because it is taller, the hold point moved from 1.0 m to 1.11 m, which keeps the
  feet as far above the ground as before. The position fix is 20 Hz and 100 ms old (revision A assumed 50 Hz and 20 ms): the ZED-X20P product summary lists RTK up to 25 Hz. The estimator now allows for the age of a fix, and its gains were swept again on tuning seeds.
- The estimator change, the 20 Hz receiver and the retuning followed a first revision B run on the held-out seeds
  (PID 76.5 %, LQR 70.6 %, PPO 46.4 %). The changes were chosen on tuning seeds only. Success limits, scenarios and
  seeds are unchanged. Both runs are reported in [results/test](../results/test/README.md).
