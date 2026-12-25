# Results on the held-out seeds: PID, LQR and PPO (revision B)

Protocol: [docs/evaluation.md](../../docs/evaluation.md). 200 held-out episodes (seeds 100000 to 100199) per
controller per scenario. Gains and weights were tuned only on tuning seeds. The learned policy is PPO-dr-s2,
picked on tuning seeds by `tvcsim/rl/select.py` ([results/ppo](../ppo/summary.md)).

```bash
uv run python -m tvcsim.evaluate --split test --controllers PID LQR PPO
uv run python -m tvcsim.stats          # paired.md, paired.json
uv run python -m tvcsim.stress         # results/stress/
uv run python -m tvcsim.stability      # linear servo-lag limit of the PID cascade
```

## Success rate

| Scenario | PID | LQR | PPO |
|---|---|---|---|
| nominal | 100.0 % | 100.0 % | 97.5 % |
| initial_tilt | 99.5 % | 96.0 % | 63.5 % |
| push | 43.0 % | 25.0 % | 11.0 % |
| wind | 95.0 % | 91.0 % | 41.5 % |
| sensor_noise | 85.0 % | 71.5 % | 38.5 % |
| slow_servo | 100.0 % | 100.0 % | 71.0 % |
| mass_error | 100.0 % | 100.0 % | 86.5 % |
| **all 1400** | **88.9 %** | **83.4 %** | **58.5 %** |

Intervals are in [table.md](table.md), paired differences with McNemar tests in [paired.md](paired.md), and success
against disturbance size in [breakdown.md](breakdown.md).

![success rate per scenario](success.png)

![hold position error and max tilt per scenario](metrics.png)

## Where each one fails

Each plot below is the lowest held-out seed of its scenario on which the controllers named gave different outcomes.

**Pushes are the weak point of all three.** Up to 1.18 N, PID lands 100 %, LQR 92 % and PPO 44 %. From 1.18 to 1.86 N
PID lands 72 % and LQR 8 %. Above 1.86 N nothing lands: the vehicle goes past the 30° tilt limit.

![PID and LQR after a push](example_push_100000.png)

**Sensor noise is second.** PID lands 85 % and LQR 71.5 %. Their most common failure is sideways speed at touchdown,
which comes from a noisy position fix that is also 100 ms old.

![a noisy case: PID lands, LQR touches down sideways](example_sensor_noise_100003.png)

**LQR is weaker than PID on large tilts.** From 25 to 30° it lands 86 % against PID's 98 %.

![a large initial tilt](example_initial_tilt_100004.png)

**PPO is below PID in every scenario** (by the smallest margin on the nominal case, [paired.md](paired.md)). Its common failures are hard and sideways touchdowns. Why it lands worse here than on the
previous vehicle has not been investigated.

![one case in wind, flown by all three](example_ppo_wind_100002.png)

## Against revision A, and one earlier run

| All 1400 flights | PID | LQR | PPO |
|---|---|---|---|
| Revision A vehicle | 88.6 % | 82.8 % | 67.7 % |
| Revision B, first run | 76.5 % | 70.6 % | 46.4 % |
| **Revision B, this run** | **88.9 %** | **83.4 %** | **58.5 %** |

The first run of revision B was much worse than revision A. The cause was looked for on tuning seeds, changing one
thing at a time:

- **Thrust margin, gimbal range and inertia** made little difference.
- **The position fix** did. It had been lowered from 50 to 10 Hz to match a real receiver, and the estimator had not
  been retuned for that; it also treated a fix that was already old as current.

Three things changed as a result: the estimator now applies a fix at the time it was measured, its gains were swept
again, and the parts list has a 20 Hz receiver (u-blox ZED-X20P; its product summary lists RTK up to 25 Hz). Then PID and
LQR were retuned, PPO retrained, and everything rerun.

Read the last row with one caveat: the held-out seeds had already been used once, for the first run, when these changes
were made. The changes were chosen on tuning seeds only, and no success limit, scenario or seed was altered.

PID and LQR are now level with revision A overall, not scenario by scenario. Revision A did better on pushes (PID 48.5 %
against 43 %) and on sensor noise (97.5 % against 85 %). PPO is still below its revision A figure.
