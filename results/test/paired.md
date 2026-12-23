# Paired comparison on the held-out seeds

Written by `uv run python -m tvcsim.stats` from `episodes.csv`. Each row compares two controllers on the same
cases. `A only` / `B only`: cases one landed and the other did not. Interval: paired bootstrap (10 000
resamples, seed 0). p: exact McNemar; Holm-adjusted within each controller pair.

| Scenario | A | B | Success A − B | 95 % interval | A only | B only | p | p (Holm) |
|---|---|---|---|---|---|---|---|---|
| nominal | PPO | PID | +0.0 pts | [+0.0, +0.0] | 0 | 0 | 1 | 1 |
| initial_tilt | PPO | PID | -20.5 pts | [-26.0, -15.0] | 0 | 41 | 9.1e-13 | 3.6e-12 |
| push | PPO | PID | -24.0 pts | [-30.0, -18.5] | 0 | 48 | 7.1e-15 | 4.3e-14 |
| wind | PPO | PID | -60.5 pts | [-67.0, -53.5] | 1 | 122 | 2.3e-35 | 1.6e-34 |
| sensor_noise | PPO | PID | -22.5 pts | [-28.5, -16.5] | 2 | 47 | 4.4e-12 | 1.3e-11 |
| slow_servo | PPO | PID | +2.0 pts | [-2.5, +6.5] | 12 | 8 | 0.5 | 1 |
| mass_error | PPO | PID | -21.0 pts | [-27.0, -15.5] | 0 | 42 | 4.5e-13 | 2.3e-12 |
| nominal | PPO | LQR | +0.0 pts | [+0.0, +0.0] | 0 | 0 | 1 | 1 |
| initial_tilt | PPO | LQR | -8.5 pts | [-15.0, -2.5] | 12 | 29 | 0.012 | 0.035 |
| push | PPO | LQR | -2.0 pts | [-6.0, +2.0] | 6 | 10 | 0.45 | 0.91 |
| wind | PPO | LQR | -56.0 pts | [-63.0, -49.0] | 1 | 113 | 1.1e-32 | 7.8e-32 |
| sensor_noise | PPO | LQR | -11.5 pts | [-18.5, -5.0] | 14 | 37 | 0.0018 | 0.0071 |
| slow_servo | PPO | LQR | -6.5 pts | [-10.0, -3.5] | 0 | 13 | 0.00024 | 0.0012 |
| mass_error | PPO | LQR | -21.0 pts | [-27.0, -15.5] | 0 | 42 | 4.5e-13 | 2.7e-12 |

## All scenarios together

| Controller | Landed | Success (95 % Wilson interval) |
|---|---|---|
| LQR | 1159 / 1400 | 82.8 % [80.7, 84.7] |
| PID | 1241 / 1400 | 88.6 % [86.9, 90.2] |
| PPO | 948 / 1400 | 67.7 % [65.2, 70.1] |
