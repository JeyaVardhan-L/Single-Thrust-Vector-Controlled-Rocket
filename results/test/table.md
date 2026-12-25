| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.33 | 0.054 | 0.00 [97%] | 0.037 | 0.27 | 0.64 | 0.0% |  |
| nominal | PID | 200 | 100.0% [98.1%, 100.0%] | 1.03 | 0.054 | 0.00 [100%] | 0.027 | 0.26 | 1.04 | 0.0% |  |
| nominal | PPO | 200 | 97.5% [94.3%, 98.9%] | 1.39 | 0.135 | 3.90 [60%] | 0.083 | 0.42 | 0.49 | 0.0% | hard touchdown (3) |
| initial_tilt | LQR | 200 | 96.0% [92.3%, 98.0%] | 5.77 | 0.248 | 3.93 [84%] | 0.037 | 0.27 | 1.39 | 2.8% | tilt over 30 deg in flight (8) |
| initial_tilt | PID | 200 | 99.5% [97.2%, 99.9%] | 5.45 | 0.264 | 2.57 [96%] | 0.050 | 0.27 | 1.69 | 6.1% | tilt over 30 deg in flight (1) |
| initial_tilt | PPO | 200 | 63.5% [56.6%, 69.9%] | 6.81 | 0.451 | 4.50 [9%] | 0.374 | 0.42 | 1.36 | 2.1% | hard touchdown (45) |
| push | LQR | 200 | 25.0% [19.5%, 31.4%] | 17.81 | 0.660 | 1.70 [14%] | 0.057 | 0.27 | 3.06 | 24.9% | tipped over in flight (133) |
| push | PID | 200 | 43.0% [36.3%, 49.9%] | 15.05 | 1.332 | 1.85 [17%] | 0.210 | 0.27 | 2.32 | 15.5% | tilt over 30 deg in flight (82) |
| push | PPO | 200 | 11.0% [7.4%, 16.1%] | 16.74 | 0.443 | 2.92 [0%] | 1.092 | 0.82 | 2.79 | 20.5% | tipped over in flight (84) |
| wind | LQR | 200 | 91.0% [86.2%, 94.2%] | 3.18 | 0.214 | 4.02 [42%] | 0.136 | 0.27 | 0.89 | 0.0% | landed off target (9) |
| wind | PID | 200 | 95.0% [91.0%, 97.3%] | 2.92 | 0.217 | 3.67 [41%] | 0.134 | 0.26 | 1.22 | 0.0% | sideways touchdown (4) |
| wind | PPO | 200 | 41.5% [34.9%, 48.4%] | 3.46 | 0.492 | 4.33 [9%] | 0.469 | 0.47 | 0.78 | 0.0% | hard touchdown (55) |
| sensor_noise | LQR | 200 | 71.5% [64.9%, 77.3%] | 2.63 | 0.166 | 4.64 [36%] | 0.161 | 0.33 | 1.29 | 0.0% | sideways touchdown (39) |
| sensor_noise | PID | 200 | 85.0% [79.4%, 89.3%] | 2.18 | 0.168 | 4.51 [52%] | 0.146 | 0.31 | 2.34 | 2.0% | sideways touchdown (21) |
| sensor_noise | PPO | 200 | 38.5% [32.0%, 45.4%] | 2.60 | 0.257 | 4.69 [12%] | 0.297 | 0.47 | 0.77 | 0.0% | hard touchdown (57) |
| slow_servo | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.57 | 0.052 | 0.67 [92%] | 0.040 | 0.27 | 0.99 | 0.0% |  |
| slow_servo | PID | 200 | 100.0% [98.1%, 100.0%] | 1.13 | 0.053 | 0.00 [100%] | 0.027 | 0.26 | 2.34 | 1.0% |  |
| slow_servo | PPO | 200 | 71.0% [64.4%, 76.8%] | 2.09 | 0.128 | 4.59 [41%] | 0.111 | 0.44 | 0.88 | 0.0% | hard touchdown (42) |
| mass_error | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.36 | 0.080 | 0.00 [96%] | 0.037 | 0.26 | 0.64 | 0.0% |  |
| mass_error | PID | 200 | 100.0% [98.1%, 100.0%] | 1.04 | 0.157 | 3.03 [76%] | 0.028 | 0.26 | 1.08 | 0.0% |  |
| mass_error | PPO | 200 | 86.5% [81.1%, 90.6%] | 1.55 | 0.234 | 3.03 [26%] | 0.134 | 0.40 | 0.50 | 0.0% | sideways touchdown (18) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
