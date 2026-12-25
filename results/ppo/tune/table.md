| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.35 | 0.055 | 0.00 [99%] | 0.038 | 0.26 | 0.63 | 0.0% |  |
| nominal | PID | 100 | 100.0% [96.3%, 100.0%] | 1.06 | 0.055 | 0.00 [100%] | 0.028 | 0.25 | 1.04 | 0.0% |  |
| nominal | PPO-dr-s0 | 100 | 59.0% [49.2%, 68.1%] | 1.06 | 0.160 | 3.16 [33%] | 0.435 | 0.43 | 0.50 | 0.0% | sideways touchdown (24) |
| nominal | PPO-dr-s1 | 100 | 78.0% [68.9%, 85.0%] | 1.81 | 0.274 | 3.87 [4%] | 0.409 | 0.31 | 0.39 | 0.0% | landed off target (22) |
| nominal | PPO-dr-s2 | 100 | 99.0% [94.6%, 99.8%] | 1.40 | 0.142 | 4.12 [62%] | 0.090 | 0.40 | 0.49 | 0.0% | sideways touchdown (1) |
| nominal | PPO-nominal-s0 | 100 | 36.0% [27.3%, 45.8%] | 1.04 | 0.136 | 3.63 [36%] | 0.469 | 0.33 | 0.71 | 0.0% | landed off target (33) |
| nominal | PPO-nominal-s1 | 100 | 66.0% [56.3%, 74.5%] | 3.01 | 0.265 | 3.50 [2%] | 0.243 | 0.24 | 0.52 | 0.0% | sideways touchdown (19) |
| nominal | PPO-nominal-s2 | 100 | 85.0% [76.7%, 90.7%] | 1.26 | 0.211 | 4.38 [1%] | 0.135 | 0.53 | 0.68 | 0.0% | hard touchdown (15) |
| initial_tilt | LQR | 100 | 95.0% [88.8%, 97.8%] | 6.21 | 0.267 | 3.86 [84%] | 0.040 | 0.25 | 1.45 | 3.5% | tilt over 30 deg in flight (4) |
| initial_tilt | PID | 100 | 98.0% [93.0%, 99.4%] | 5.78 | 0.277 | 2.88 [93%] | 0.051 | 0.25 | 1.72 | 6.9% | tilt over 30 deg in flight (2) |
| initial_tilt | PPO-dr-s0 | 100 | 18.0% [11.7%, 26.7%] | 7.00 | 0.723 | nan [0%] | 0.534 | 0.44 | 1.10 | 1.9% | sideways touchdown (58) |
| initial_tilt | PPO-dr-s1 | 100 | 53.0% [43.3%, 62.5%] | 8.05 | 0.539 | 4.89 [6%] | 0.417 | 0.33 | 1.25 | 0.2% | landed off target (35) |
| initial_tilt | PPO-dr-s2 | 100 | 53.0% [43.3%, 62.5%] | 6.98 | 0.503 | 4.54 [7%] | 0.399 | 0.42 | 1.42 | 2.5% | hard touchdown (29) |
| initial_tilt | PPO-nominal-s0 | 100 | 18.0% [11.7%, 26.7%] | 6.66 | 0.548 | 4.85 [5%] | 0.625 | 0.45 | 1.67 | 3.8% | sideways touchdown (24) |
| initial_tilt | PPO-nominal-s1 | 100 | 7.0% [3.4%, 13.7%] | 9.31 | 0.638 | nan [0%] | 0.583 | 0.52 | 1.43 | 2.7% | sideways touchdown (35) |
| initial_tilt | PPO-nominal-s2 | 100 | 62.0% [52.2%, 70.9%] | 6.06 | 0.428 | 4.52 [11%] | 0.225 | 0.55 | 1.65 | 4.5% | hard touchdown (34) |
| push | LQR | 100 | 28.0% [20.1%, 37.5%] | 16.53 | 0.358 | 2.14 [14%] | 0.070 | 0.25 | 2.92 | 20.9% | tipped over in flight (67) |
| push | PID | 100 | 44.0% [34.7%, 53.8%] | 14.27 | 0.473 | 2.00 [19%] | 0.163 | 0.27 | 2.29 | 15.4% | tilt over 30 deg in flight (30) |
| push | PPO-dr-s0 | 100 | 1.0% [0.2%, 5.4%] | 14.67 | 0.469 | nan [0%] | 0.867 | 0.50 | 2.48 | 17.4% | tipped over in flight (46) |
| push | PPO-dr-s1 | 100 | 15.0% [9.3%, 23.3%] | 15.85 | 0.410 | nan [0%] | 0.765 | 0.56 | 2.45 | 17.5% | tipped over in flight (46) |
| push | PPO-dr-s2 | 100 | 11.0% [6.3%, 18.6%] | 15.30 | 0.379 | 2.65 [2%] | 0.916 | 0.57 | 2.40 | 18.6% | tipped over in flight (45) |
| push | PPO-nominal-s0 | 100 | 2.0% [0.6%, 7.0%] | 14.77 | 0.368 | nan [0%] | 1.212 | 0.54 | 2.78 | 19.6% | tipped over in flight (48) |
| push | PPO-nominal-s1 | 100 | 1.0% [0.2%, 5.4%] | 14.95 | 0.449 | nan [0%] | 0.806 | 0.77 | 2.73 | 19.0% | tipped over in flight (55) |
| push | PPO-nominal-s2 | 100 | 13.0% [7.8%, 21.0%] | 14.69 | 0.404 | 3.27 [2%] | 0.671 | 0.64 | 2.54 | 19.1% | tipped over in flight (43) |
| wind | LQR | 100 | 97.0% [91.5%, 99.0%] | 3.60 | 0.246 | 3.64 [40%] | 0.131 | 0.25 | 0.91 | 0.0% | sideways touchdown (1) |
| wind | PID | 100 | 99.0% [94.6%, 99.8%] | 3.35 | 0.247 | 2.03 [37%] | 0.124 | 0.25 | 1.24 | 0.0% | tilted touchdown (1) |
| wind | PPO-dr-s0 | 100 | 23.0% [15.8%, 32.2%] | 3.78 | 0.704 | 4.42 [6%] | 0.909 | 0.48 | 0.81 | 0.0% | hard touchdown (19) |
| wind | PPO-dr-s1 | 100 | 22.0% [15.0%, 31.1%] | 4.10 | 0.627 | 3.95 [2%] | 1.012 | 0.37 | 0.74 | 0.0% | landed off target (45) |
| wind | PPO-dr-s2 | 100 | 45.0% [35.6%, 54.8%] | 3.95 | 0.545 | 4.66 [15%] | 0.442 | 0.41 | 0.84 | 0.0% | hard touchdown (20) |
| wind | PPO-nominal-s0 | 100 | 22.0% [15.0%, 31.1%] | 3.79 | 0.629 | 3.52 [4%] | 0.970 | 0.47 | 0.87 | 0.0% | sideways touchdown (23) |
| wind | PPO-nominal-s1 | 100 | 11.0% [6.3%, 18.6%] | 4.98 | 0.677 | 4.72 [1%] | 0.995 | 0.43 | 0.83 | 0.0% | sideways touchdown (34) |
| wind | PPO-nominal-s2 | 100 | 37.0% [28.2%, 46.8%] | 3.48 | 0.541 | 3.32 [2%] | 0.565 | 0.52 | 0.91 | 0.0% | hard touchdown (27) |
| sensor_noise | LQR | 100 | 77.0% [67.8%, 84.2%] | 2.81 | 0.178 | 4.53 [32%] | 0.176 | 0.36 | 1.30 | 0.0% | sideways touchdown (14) |
| sensor_noise | PID | 100 | 84.0% [75.6%, 89.9%] | 2.36 | 0.183 | 4.60 [46%] | 0.154 | 0.34 | 2.42 | 2.4% | sideways touchdown (11) |
| sensor_noise | PPO-dr-s0 | 100 | 12.0% [7.0%, 19.8%] | 2.09 | 0.292 | 4.85 [6%] | 0.657 | 0.47 | 0.81 | 0.0% | sideways touchdown (48) |
| sensor_noise | PPO-dr-s1 | 100 | 15.0% [9.3%, 23.3%] | 3.16 | 0.356 | 4.74 [5%] | 0.552 | 0.44 | 0.60 | 0.0% | sideways touchdown (37) |
| sensor_noise | PPO-dr-s2 | 100 | 36.0% [27.3%, 45.8%] | 2.60 | 0.267 | 4.71 [15%] | 0.305 | 0.48 | 0.77 | 0.0% | hard touchdown (30) |
| sensor_noise | PPO-nominal-s0 | 100 | 16.0% [10.1%, 24.4%] | 2.07 | 0.258 | 4.86 [4%] | 0.541 | 0.41 | 0.98 | 0.0% | sideways touchdown (40) |
| sensor_noise | PPO-nominal-s1 | 100 | 16.0% [10.1%, 24.4%] | 4.38 | 0.392 | nan [0%] | 0.429 | 0.63 | 0.83 | 0.0% | hard touchdown (53) |
| sensor_noise | PPO-nominal-s2 | 100 | 39.0% [30.0%, 48.8%] | 2.35 | 0.303 | 4.92 [7%] | 0.253 | 0.57 | 1.01 | 0.0% | hard touchdown (46) |
| slow_servo | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.55 | 0.057 | 0.00 [97%] | 0.039 | 0.26 | 0.96 | 0.0% |  |
| slow_servo | PID | 100 | 100.0% [96.3%, 100.0%] | 1.15 | 0.056 | 0.00 [100%] | 0.028 | 0.25 | 2.33 | 0.8% |  |
| slow_servo | PPO-dr-s0 | 100 | 57.0% [47.2%, 66.3%] | 1.15 | 0.157 | 3.81 [33%] | 0.431 | 0.45 | 0.91 | 0.0% | sideways touchdown (28) |
| slow_servo | PPO-dr-s1 | 100 | 79.0% [70.0%, 85.8%] | 2.37 | 0.266 | 4.71 [7%] | 0.401 | 0.34 | 0.60 | 0.0% | landed off target (18) |
| slow_servo | PPO-dr-s2 | 100 | 76.0% [66.8%, 83.3%] | 2.20 | 0.139 | 4.49 [38%] | 0.105 | 0.41 | 0.83 | 0.0% | hard touchdown (14) |
| slow_servo | PPO-nominal-s0 | 100 | 46.0% [36.6%, 55.7%] | 1.51 | 0.148 | 4.18 [19%] | 0.449 | 0.36 | 1.73 | 0.0% | sideways touchdown (28) |
| slow_servo | PPO-nominal-s1 | 100 | 73.0% [63.6%, 80.7%] | 3.49 | 0.275 | 4.69 [3%] | 0.265 | 0.24 | 0.89 | 0.0% | sideways touchdown (18) |
| slow_servo | PPO-nominal-s2 | 100 | 76.0% [66.8%, 83.3%] | 1.58 | 0.213 | 4.42 [1%] | 0.128 | 0.54 | 1.12 | 0.0% | hard touchdown (22) |
| mass_error | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.37 | 0.084 | 1.75 [98%] | 0.038 | 0.26 | 0.66 | 0.0% |  |
| mass_error | PID | 100 | 100.0% [96.3%, 100.0%] | 1.05 | 0.167 | 3.22 [73%] | 0.027 | 0.26 | 1.09 | 0.0% |  |
| mass_error | PPO-dr-s0 | 100 | 46.0% [36.6%, 55.7%] | 1.14 | 0.320 | 4.55 [6%] | 0.479 | 0.43 | 0.50 | 0.0% | landed off target (34) |
| mass_error | PPO-dr-s1 | 100 | 61.0% [51.2%, 70.0%] | 1.85 | 0.309 | 3.30 [13%] | 0.402 | 0.35 | 0.42 | 0.0% | landed off target (33) |
| mass_error | PPO-dr-s2 | 100 | 96.0% [90.2%, 98.4%] | 1.54 | 0.249 | 3.94 [22%] | 0.136 | 0.38 | 0.50 | 0.0% | sideways touchdown (4) |
| mass_error | PPO-nominal-s0 | 100 | 37.0% [28.2%, 46.8%] | 1.08 | 0.173 | 0.00 [25%] | 0.485 | 0.38 | 0.72 | 0.0% | landed off target (45) |
| mass_error | PPO-nominal-s1 | 100 | 38.0% [29.1%, 47.8%] | 3.16 | 0.338 | nan [0%] | 0.417 | 0.30 | 0.54 | 0.0% | sideways touchdown (36) |
| mass_error | PPO-nominal-s2 | 100 | 81.0% [72.2%, 87.5%] | 1.45 | 0.234 | 2.21 [25%] | 0.193 | 0.53 | 0.68 | 0.0% | hard touchdown (19) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
