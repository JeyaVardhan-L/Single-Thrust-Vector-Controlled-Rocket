# Paired comparison on the held-out seeds

Written by `uv run python -m tvcsim.stats` from `episodes.csv`. Each row compares two controllers on the same
cases. `A only` / `B only`: cases one landed and the other did not. Interval: paired bootstrap (10 000
resamples, seed 0). p: exact McNemar; Holm-adjusted within each controller pair.

| Scenario | A | B | Success A − B | 95 % interval | A only | B only | p | p (Holm) |
|---|---|---|---|---|---|---|---|---|
| nominal | PPO | PID | -2.5 pts | [-5.0, -0.5] | 0 | 5 | 0.062 | 0.062 |
| initial_tilt | PPO | PID | -36.0 pts | [-43.0, -29.5] | 0 | 72 | 4.2e-22 | 2.1e-21 |
| push | PPO | PID | -32.0 pts | [-38.5, -25.5] | 0 | 64 | 1.1e-19 | 4.3e-19 |
| wind | PPO | PID | -53.5 pts | [-60.5, -46.5] | 0 | 107 | 1.2e-32 | 8.6e-32 |
| sensor_noise | PPO | PID | -46.5 pts | [-54.5, -38.5] | 7 | 100 | 3.5e-22 | 2.1e-21 |
| slow_servo | PPO | PID | -29.0 pts | [-35.5, -23.0] | 0 | 58 | 6.9e-18 | 2.1e-17 |
| mass_error | PPO | PID | -13.5 pts | [-18.5, -9.0] | 0 | 27 | 1.5e-08 | 3e-08 |
| nominal | PPO | LQR | -2.5 pts | [-5.0, -0.5] | 0 | 5 | 0.062 | 0.062 |
| initial_tilt | PPO | LQR | -32.5 pts | [-39.5, -26.0] | 1 | 66 | 9.2e-19 | 5.5e-18 |
| push | PPO | LQR | -14.0 pts | [-19.0, -9.5] | 0 | 28 | 7.5e-09 | 2.2e-08 |
| wind | PPO | LQR | -49.5 pts | [-56.5, -42.5] | 0 | 99 | 3.2e-30 | 2.2e-29 |
| sensor_noise | PPO | LQR | -33.0 pts | [-41.5, -24.5] | 16 | 82 | 7.4e-12 | 3e-11 |
| slow_servo | PPO | LQR | -29.0 pts | [-35.5, -23.0] | 0 | 58 | 6.9e-18 | 3.5e-17 |
| mass_error | PPO | LQR | -13.5 pts | [-18.5, -9.0] | 0 | 27 | 1.5e-08 | 3e-08 |

## All scenarios together

| Controller | Landed | Success (95 % Wilson interval) |
|---|---|---|
| LQR | 1167 / 1400 | 83.4 % [81.3, 85.2] |
| PID | 1245 / 1400 | 88.9 % [87.2, 90.5] |
| PPO | 819 / 1400 | 58.5 % [55.9, 61.1] |
