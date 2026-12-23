| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.01 | 0.036 | 0.00 [100%] | 0.020 | 0.24 | 0.60 | 0.0% |  |
| nominal | PID | 200 | 100.0% [98.1%, 100.0%] | 0.82 | 0.030 | 0.00 [100%] | 0.017 | 0.25 | 1.76 | 0.4% |  |
| nominal | PPO | 200 | 100.0% [98.1%, 100.0%] | 2.28 | 0.366 | nan [0%] | 0.396 | 0.34 | 0.99 | 0.0% |  |
| initial_tilt | LQR | 200 | 87.5% [82.2%, 91.4%] | 6.38 | 0.216 | 2.72 [94%] | 0.021 | 0.24 | 1.56 | 5.6% | tilt over 30 deg in flight (16) |
| initial_tilt | PID | 200 | 99.5% [97.2%, 99.9%] | 5.86 | 0.221 | 2.30 [88%] | 0.035 | 0.25 | 2.29 | 7.8% | tilt over 30 deg in flight (1) |
| initial_tilt | PPO | 200 | 79.0% [72.8%, 84.1%] | 6.91 | 0.515 | nan [0%] | 0.406 | 0.33 | 1.57 | 3.4% | landed off target (36) |
| push | LQR | 200 | 26.5% [20.9%, 33.0%] | 18.16 | 0.785 | 2.62 [21%] | 0.024 | 0.24 | 3.16 | 39.4% | tipped over in flight (136) |
| push | PID | 200 | 48.5% [41.7%, 55.4%] | 14.33 | 1.499 | 2.64 [32%] | 0.302 | 0.25 | 2.71 | 18.3% | tilt over 30 deg in flight (81) |
| push | PPO | 200 | 24.5% [19.1%, 30.9%] | 15.62 | 0.561 | nan [0%] | 0.470 | 0.36 | 2.84 | 20.4% | tipped over in flight (71) |
| wind | LQR | 200 | 79.0% [72.8%, 84.1%] | 4.93 | 0.239 | 4.06 [34%] | 0.161 | 0.25 | 1.57 | 0.0% | sideways touchdown (18) |
| wind | PID | 200 | 83.5% [77.7%, 88.0%] | 4.45 | 0.214 | 3.58 [39%] | 0.120 | 0.25 | 2.27 | 1.4% | sideways touchdown (17) |
| wind | PPO | 200 | 23.0% [17.7%, 29.3%] | 4.83 | 0.639 | 4.65 [0%] | 0.854 | 0.29 | 1.57 | 0.0% | landed off target (66) |
| sensor_noise | LQR | 200 | 86.5% [81.1%, 90.6%] | 2.62 | 0.115 | 4.25 [38%] | 0.114 | 0.31 | 1.41 | 0.0% | sideways touchdown (22) |
| sensor_noise | PID | 200 | 97.5% [94.3%, 98.9%] | 2.15 | 0.103 | 3.99 [56%] | 0.085 | 0.28 | 3.66 | 22.6% | sideways touchdown (5) |
| sensor_noise | PPO | 200 | 75.0% [68.6%, 80.5%] | 2.68 | 0.380 | nan [0%] | 0.420 | 0.37 | 1.55 | 0.0% | landed off target (34) |
| slow_servo | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.24 | 0.035 | 0.00 [98%] | 0.022 | 0.25 | 0.96 | 0.0% |  |
| slow_servo | PID | 200 | 91.5% [86.8%, 94.6%] | 1.05 | 0.032 | 0.00 [92%] | 0.019 | 0.25 | 4.15 | 36.4% | tilt over 30 deg in flight (11) |
| slow_servo | PPO | 200 | 93.5% [89.2%, 96.2%] | 2.79 | 0.359 | nan [0%] | 0.398 | 0.34 | 3.68 | 5.7% | hard touchdown (11) |
| mass_error | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.01 | 0.042 | 0.00 [100%] | 0.020 | 0.24 | 0.61 | 0.0% |  |
| mass_error | PID | 200 | 100.0% [98.1%, 100.0%] | 0.83 | 0.154 | 2.93 [90%] | 0.017 | 0.24 | 1.79 | 0.4% |  |
| mass_error | PPO | 200 | 79.0% [72.8%, 84.1%] | 2.39 | 0.381 | nan [0%] | 0.416 | 0.33 | 1.02 | 0.0% | landed off target (42) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
