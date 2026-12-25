# Paired comparison on the held-out seeds

Written by `uv run python -m tvcsim.stats` from `episodes.csv`. Each row compares two controllers on the same
cases. `A only` / `B only`: cases one landed and the other did not. Interval: paired bootstrap (10 000
resamples, seed 0). p: exact McNemar; Holm-adjusted within each controller pair.

| Scenario | A | B | Success A − B | 95 % interval | A only | B only | p | p (Holm) |
|---|---|---|---|---|---|---|---|---|
| nominal | PPO | PID | -3.0 pts | [-5.5, -1.0] | 0 | 6 | 0.031 | 0.031 |
| initial_tilt | PPO | PID | -77.0 pts | [-82.5, -71.0] | 0 | 154 | 8.8e-47 | 6.1e-46 |
| push | PPO | PID | -16.0 pts | [-21.0, -11.0] | 0 | 32 | 4.7e-10 | 1.4e-09 |
| wind | PPO | PID | -57.0 pts | [-64.0, -50.0] | 0 | 114 | 9.6e-35 | 5.8e-34 |
| sensor_noise | PPO | PID | -16.0 pts | [-22.5, -10.0] | 8 | 40 | 3.3e-06 | 6.6e-06 |
| slow_servo | PPO | PID | -19.5 pts | [-25.5, -14.0] | 1 | 40 | 3.8e-11 | 1.5e-10 |
| mass_error | PPO | PID | -22.0 pts | [-28.0, -16.5] | 0 | 44 | 1.1e-13 | 5.7e-13 |
| nominal | PPO | LQR | -3.0 pts | [-5.5, -1.0] | 0 | 6 | 0.031 | 0.062 |
| initial_tilt | PPO | LQR | -54.0 pts | [-61.5, -47.0] | 3 | 111 | 2.4e-29 | 1.4e-28 |
| push | PPO | LQR | -13.5 pts | [-18.0, -9.0] | 0 | 27 | 1.5e-08 | 6e-08 |
| wind | PPO | LQR | -56.0 pts | [-63.0, -49.0] | 0 | 112 | 3.9e-34 | 2.7e-33 |
| sensor_noise | PPO | LQR | -15.0 pts | [-22.5, -7.5] | 18 | 48 | 0.00029 | 0.00086 |
| slow_servo | PPO | LQR | -5.5 pts | [-11.0, +0.0] | 12 | 23 | 0.09 | 0.09 |
| mass_error | PPO | LQR | -22.0 pts | [-28.0, -16.5] | 0 | 44 | 1.1e-13 | 5.7e-13 |

## All scenarios together

| Controller | Landed | Success (95 % Wilson interval) |
|---|---|---|
| LQR | 988 / 1400 | 70.6 % [68.1, 72.9] |
| PID | 1071 / 1400 | 76.5 % [74.2, 78.6] |
| PPO | 650 / 1400 | 46.4 % [43.8, 49.0] |
