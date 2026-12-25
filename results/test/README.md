# Results on the held-out seeds: PID, LQR and PPO (revision B)

Protocol: [docs/evaluation.md](../../docs/evaluation.md). 200 held-out episodes (seeds 100000 to 100199) per
controller per scenario. Gains and weights were tuned only on tuning seeds. The learned policy is PPO-nominal-s0,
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
| nominal | 100.0 % | 100.0 % | 97.0 % |
| initial_tilt | 96.0 % | 73.0 % | 19.0 % |
| push | 20.0 % | 17.5 % | 4.0 % |
| wind | 85.0 % | 84.0 % | 28.0 % |
| sensor_noise | 36.0 % | 35.0 % | 20.0 % |
| slow_servo | 98.5 % | 84.5 % | 79.0 % |
| mass_error | 100.0 % | 100.0 % | 78.0 % |
| **all 1400** | **76.5 %** | **70.6 %** | **46.4 %** |

Intervals are in [table.md](table.md), paired differences with McNemar tests in [paired.md](paired.md), and success
against disturbance size in [breakdown.md](breakdown.md).

![success rate per scenario](success.png)

![hold position error and max tilt per scenario](metrics.png)

## Where each one fails

**Pushes beat all three.** Below 1.18 N, PID lands 78 %, LQR 68 % and PPO 16 %. Above it almost nothing lands. The
gimbal sits on its 6.5° stop while the vehicle drifts about a metre.

![PID and LQR after a push](example_push_100002.png)

**Sensor noise is the other weak point.** PID and LQR land about a third of these, mostly failing on sideways speed
at touchdown: the position fix arrives only ten times a second and is noisy.

![a noisy case that both lose](example_sensor_noise_100002.png)

**LQR fails on large tilts and on a slow servo.** From 25 to 30° it lands 30 % against PID's 86 %. With a servo time
constant of 127 to 150 ms it lands 38 % against 94 %: an oscillation grows with the gimbal against its stops.

![a slow servo: PID holds, LQR diverges](example_slow_servo_100002.png)

![a large initial tilt](example_initial_tilt_100001.png)

**PPO is worse than PID in all seven scenarios.** Its common failures are touching the ground while it should be
holding height, and touching down sideways. Training with domain randomisation made the policies worse here.

![one case in wind, flown by all three](example_ppo_wind_100005.png)

## Against revision A

The same protocol on the previous vehicle gave PID 88.6 %, LQR 82.8 % and PPO 67.7 %. Revision B is harder to fly in
this simulator, mainly on pushes (PID 48.5 to 20 %) and sensor noise (97.5 to 36 %). Two things changed at once that
could explain it, and their shares have not been separated: the thrust-to-weight ratio fell from about 2.5 to 1.76,
and the position fix fell from 50 to 10 Hz, which is what the receiver now on the parts list can deliver.
