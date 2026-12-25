# Paired comparison on the held-out seeds

Written by `uv run python -m tvcsim.stats` from `episodes.csv`. Each row compares two controllers on the same
cases. `A only` / `B only`: cases one landed and the other did not. Interval: paired bootstrap (10 000
resamples, seed 0). p: exact McNemar; Holm-adjusted within each controller pair.

| Scenario | A | B | Success A − B | 95 % interval | A only | B only | p | p (Holm) |
|---|---|---|---|---|---|---|---|---|
| nominal | PPO | PID | -1.5 pts | [-3.5, +0.0] | 0 | 3 | 0.25 | 0.25 |
| initial_tilt | PPO | PID | -35.5 pts | [-42.5, -29.0] | 0 | 71 | 8.5e-22 | 4.2e-21 |
| push | PPO | PID | -31.5 pts | [-38.0, -25.0] | 0 | 63 | 2.2e-19 | 8.7e-19 |
| wind | PPO | PID | -53.5 pts | [-60.5, -46.5] | 0 | 107 | 1.2e-32 | 8.6e-32 |
| sensor_noise | PPO | PID | -46.5 pts | [-54.0, -38.5] | 7 | 100 | 3.5e-22 | 2.1e-21 |
| slow_servo | PPO | PID | -30.5 pts | [-37.0, -24.5] | 0 | 61 | 8.7e-19 | 2.6e-18 |
| mass_error | PPO | PID | -14.0 pts | [-19.0, -9.5] | 0 | 28 | 7.5e-09 | 1.5e-08 |
| nominal | PPO | LQR | -1.5 pts | [-3.5, +0.0] | 0 | 3 | 0.25 | 0.25 |
| initial_tilt | PPO | LQR | -32.0 pts | [-39.0, -25.5] | 1 | 65 | 1.8e-18 | 9.1e-18 |
| push | PPO | LQR | -13.5 pts | [-18.5, -9.0] | 0 | 27 | 1.5e-08 | 3e-08 |
| wind | PPO | LQR | -49.5 pts | [-56.5, -42.5] | 0 | 99 | 3.2e-30 | 2.2e-29 |
| sensor_noise | PPO | LQR | -33.5 pts | [-42.0, -24.5] | 16 | 83 | 4.4e-12 | 1.8e-11 |
| slow_servo | PPO | LQR | -30.5 pts | [-37.0, -24.5] | 0 | 61 | 8.7e-19 | 5.2e-18 |
| mass_error | PPO | LQR | -14.0 pts | [-19.0, -9.5] | 0 | 28 | 7.5e-09 | 2.2e-08 |

## All scenarios together

| Controller | Landed | Success (95 % Wilson interval) |
|---|---|---|
| LQR | 1168 / 1400 | 83.4 % [81.4, 85.3] |
| PID | 1245 / 1400 | 88.9 % [87.2, 90.5] |
| PPO | 819 / 1400 | 58.5 % [55.9, 61.1] |
