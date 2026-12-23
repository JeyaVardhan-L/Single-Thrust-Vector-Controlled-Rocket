# Results on the held-out seeds: PID, LQR and PPO

Protocol: [docs/evaluation.md](../../docs/evaluation.md). 200 held-out episodes (seeds 100000 to 100199) per
controller per scenario, 2800 in all. Gains and weights were tuned only on tuning seeds 0 to 39
([results/tuning](../tuning)).

```bash
uv run python -m tvcsim.evaluate --split test     # table.md, breakdown.md, summary.json, episodes.csv, success.png, metrics.png (≈ 7 min on 10 cores)
uv run python -m tvcsim.plot_episode push 100000 --out results/test/example_push_100000.png
uv run python -m tvcsim.plot_episode initial_tilt 100004 --out results/test/example_initial_tilt_100004.png
uv run python -m tvcsim.plot_episode slow_servo 100024 --out results/test/example_slow_servo_100024.png
uv run python -m tvcsim.plot_episode sensor_noise 100004 --out results/test/example_sensor_noise_100004.png
uv run python -m tvcsim.stability                 # linear servo-lag limit of the PID cascade
```

Phase 4 added the learned controller (PPO-dr-s1, picked on tuning seeds by `tvcsim/rl/select.py`, see
[results/ppo](../ppo/summary.md)) and reran all three on the same frozen protocol. The PID and LQR rows of
`episodes.csv` are byte-identical to the Phase 2 run.

```bash
uv run python -m tvcsim.evaluate --split test --controllers PID LQR PPO   # ≈ 9 min on 10 cores
uv run python -m tvcsim.stats                                              # paired.md, paired.json
uv run python -m tvcsim.plot_episode wind 100001 --controllers PID LQR PPO --out results/test/example_ppo_wind_100001.png
uv run python -m tvcsim.plot_episode mass_error 100000 --controllers PID LQR PPO --out results/test/example_ppo_mass_error_100000.png
uv run python -m tvcsim.plot_episode push 100000 --controllers PID LQR PPO --out results/test/example_ppo_push_100000.png
```

## Success rate

| Scenario | PID | LQR | PPO |
|---|---|---|---|
| nominal | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] |
| initial_tilt | 99.5 % [97.2, 99.9] | 87.5 % [82.2, 91.4] | 79.0 % [72.8, 84.1] |
| push | 48.5 % [41.7, 55.4] | 26.5 % [20.9, 33.0] | 24.5 % [19.1, 30.9] |
| wind | 83.5 % [77.7, 88.0] | 79.0 % [72.8, 84.1] | 23.0 % [17.7, 29.3] |
| sensor_noise | 97.5 % [94.3, 98.9] | 86.5 % [81.1, 90.6] | 75.0 % [68.6, 80.5] |
| slow_servo | 91.5 % [86.8, 94.6] | 100.0 % [98.1, 100] | 93.5 % [89.2, 96.2] |
| mass_error | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] | 79.0 % [72.8, 84.1] |
| **all 1400** | **88.6 % [86.9, 90.2]** | **82.8 % [80.7, 84.7]** | **67.7 % [65.2, 70.1]** |

95 % Wilson intervals in brackets. Paired differences on the same cases, with exact McNemar tests and Holm
correction: [paired.md](paired.md). PPO is worse than PID in every disturbed scenario except slow servo
(+2.0 points, interval −2.5 to +6.5, p = 0.5), and worse than LQR except on pushes (−2.0, −6.0 to +2.0) where the
two are not distinguishable.

## Where PPO fails

PPO lands all 200 nominal cases, but its median hold position error is 0.37 m RMS (PID 0.03 m,
[table.md](table.md)) and its median landing error is 0.40 m, close to the 0.5 m limit. Any disturbance that
adds an offset pushes it over: "landed off target" is its main failure for initial tilt (36), sensor noise (34),
mass error (42) and wind (66).

![PPO stays offset with a mass error](example_ppo_mass_error_100000.png)

In wind it also hovers: in [this case](example_ppo_wind_100001.png) it stops descending at about 0.4 m and holds
there until the 14 s limit, while PID and LQR land at 8 s. The pilot runs showed the same habit (hover rather than
risk a bad landing, `tvcsim/rl/reward.py`); the final reward reduced it but did not remove it under wind.

On pushes it is no worse than LQR; in [push seed 100000](example_ppo_push_100000.png) it recovers where LQR tips
over.

## Phase 2: PID and LQR

Full metrics: [table.md](table.md). Success against disturbance size:
[breakdown.md](breakdown.md).

![success rate per scenario](success.png)

![hold position error and max tilt per scenario](metrics.png)

## Where each controller fails, and why

### LQR fails on large tilts and pushes: it leans too far chasing position

From a 25 to 30° start LQR succeeds in 62 % of episodes against 98 % for PID; for pushes of 1.2 to 1.9 N, 8 %
against 82 % ([breakdown.md](breakdown.md)).

![LQR and PID after a push](example_push_100000.png)

In the traces the disturbance carries the vehicle 1.3 m off station. LQR's gain matrix feeds that position error
straight into the gimbal, so it leans hard to come back, the gimbal sits on its 6.5° stop, and each swing
overshoots further (40°, then 52°, then over). The PID cascade turns position error into a tilt *set-point* and
caps it at 15°, so it drifts further (1.5 m) but stays upright and walks back. LQR is optimal only for the linear,
unconstrained model; once the gimbal saturates for most of a second, the small-angle model and the missing limits
are what decide the outcome. The same pattern is in [example_initial_tilt_100004.png](example_initial_tilt_100004.png):
LQR reaches 43°, PID holds 15°.

### PID fails with a slow servo: the tuned loop runs out of phase margin

With a servo time constant of 127 to 150 ms (4 to 5× nominal) PID succeeds in 66 % of episodes; LQR in 100 %.
Every PID failure has a time constant of 134 ms or more.

![PID and LQR with a slow servo](example_slow_servo_100024.png)

The trace shows a ~1 Hz tilt oscillation that grows over several seconds with the gimbal pinned at its limit.
`tvcsim.stability` closes the PID loops around the linear hover model: the tuned gains lose stability above a
153 ms servo time constant (the hand design above 161 ms). Sensor delay and saturation in the full simulation move
the onset down to the observed 134 ms. LQR models the servo lag as a state and uses gentler gains, so it keeps its
margin. The margin was spent by tuning ([PID.json](../tuning/PID.json)): the stiffer position loop alone
(Kp 1.2 → 2.35, Kd 1.8 → 2.52) would lower the linear limit to 137 ms; the higher rate gain (12 → 48 /s) wins some
back, giving 153 ms for the full tuned set.

### Both lose in strong wind and heavy sensor noise

Above 4.7 m/s of steady wind PID succeeds in 50 % and LQR in 34 %: the drag torque at the centre of pressure
needs about 4° of the 6.5° gimbal, and gusts take the rest. Failures are mostly sideways or tilted touchdowns.

At 8 to 10× the datasheet noise both wander ±0.2 m at about 1 Hz ([example](example_sensor_noise_100004.png)); LQR
touches down above the 0.4 m/s sideways limit more often (64 % success against 90 %). The PID's high rate gain turns
the noise into a gimbal that chatters against its stops (23 % of the time saturated) without losing the vehicle.

### Neither fails on mass error or nominal

Mass ± 20 %, CoM ± 20 mm and inertia ± 25 % cost nothing measurable: both have integral action, and the plant
gain error is within what the loops tolerate.

## What this means for Phase 3

- The hard cases are the ones where actuators saturate (big pushes, big tilts, strong wind). No linear controller
  here uses the spare thrust: at hover the vehicle has 2.5× the thrust it needs, and gimbal authority grows with
  thrust. A learned controller could exploit that; whether it does is a Phase 3 question.
- The upper part of the push range is beyond what either controller recovers (0 % above 2.3 N).
