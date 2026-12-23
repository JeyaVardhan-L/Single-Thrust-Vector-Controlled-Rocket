| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 100 | 100.0% [96.3%, 100.0%] | 0.98 | 0.035 | 0.00 [100%] | 0.019 | 0.24 | 0.60 | 0.0% |  |
| nominal | PID | 100 | 100.0% [96.3%, 100.0%] | 0.81 | 0.031 | 0.00 [100%] | 0.017 | 0.24 | 1.76 | 0.3% |  |
| nominal | PPO-dr-s0 | 100 | 100.0% [96.3%, 100.0%] | 1.23 | 0.162 | 3.04 [52%] | 0.142 | 0.32 | 1.90 | 0.0% |  |
| nominal | PPO-dr-s1 | 100 | 100.0% [96.3%, 100.0%] | 2.29 | 0.372 | nan [0%] | 0.405 | 0.34 | 0.97 | 0.0% |  |
| nominal | PPO-dr-s2 | 100 | 100.0% [96.3%, 100.0%] | 1.05 | 0.220 | nan [0%] | 0.271 | 0.47 | 1.33 | 1.0% |  |
| nominal | PPO-nominal-s0 | 100 | 100.0% [96.3%, 100.0%] | 0.80 | 0.285 | nan [0%] | 0.279 | 0.43 | 0.52 | 0.2% |  |
| nominal | PPO-nominal-s1 | 100 | 100.0% [96.3%, 100.0%] | 0.82 | 0.253 | nan [0%] | 0.319 | 0.28 | 0.53 | 0.0% |  |
| nominal | PPO-nominal-s2 | 100 | 100.0% [96.3%, 100.0%] | 0.93 | 0.359 | nan [0%] | 0.255 | 0.41 | 0.71 | 0.0% |  |
| initial_tilt | LQR | 100 | 86.0% [77.9%, 91.5%] | 6.94 | 0.228 | 2.78 [89%] | 0.021 | 0.24 | 1.62 | 7.2% | tipped over in flight (10) |
| initial_tilt | PID | 100 | 98.0% [93.0%, 99.4%] | 6.23 | 0.239 | 2.35 [84%] | 0.036 | 0.24 | 2.31 | 7.8% | tilt over 30 deg in flight (2) |
| initial_tilt | PPO-dr-s0 | 100 | 58.0% [48.2%, 67.2%] | 6.81 | 0.606 | 4.88 [1%] | 0.241 | 0.36 | 1.86 | 5.1% | sideways touchdown (32) |
| initial_tilt | PPO-dr-s1 | 100 | 70.0% [60.4%, 78.1%] | 7.58 | 0.538 | nan [0%] | 0.391 | 0.32 | 1.59 | 3.9% | landed off target (28) |
| initial_tilt | PPO-dr-s2 | 100 | 32.0% [23.7%, 41.7%] | 11.18 | 0.609 | nan [0%] | 0.454 | 0.42 | 1.88 | 6.0% | sideways touchdown (40) |
| initial_tilt | PPO-nominal-s0 | 100 | 63.0% [53.2%, 71.8%] | 6.15 | 0.613 | nan [0%] | 0.317 | 0.44 | 1.51 | 4.4% | sideways touchdown (30) |
| initial_tilt | PPO-nominal-s1 | 100 | 47.0% [37.5%, 56.7%] | 6.02 | 0.606 | nan [0%] | 0.421 | 0.26 | 1.63 | 5.3% | landed off target (31) |
| initial_tilt | PPO-nominal-s2 | 100 | 28.0% [20.1%, 37.5%] | 9.90 | 0.573 | nan [0%] | 0.298 | 0.34 | 2.32 | 13.0% | ground contact during hold (46) |
| push | LQR | 100 | 29.0% [21.0%, 38.5%] | 17.52 | 0.668 | 2.93 [26%] | 0.021 | 0.24 | 3.09 | 37.7% | tipped over in flight (68) |
| push | PID | 100 | 49.0% [39.4%, 58.7%] | 14.14 | 0.877 | 2.54 [32%] | 0.219 | 0.25 | 2.70 | 18.1% | tilt over 30 deg in flight (33) |
| push | PPO-dr-s0 | 100 | 16.0% [10.1%, 24.4%] | 14.89 | 0.585 | 3.03 [6%] | 0.541 | 0.52 | 2.90 | 19.6% | tipped over in flight (32) |
| push | PPO-dr-s1 | 100 | 29.0% [21.0%, 38.5%] | 14.17 | 0.475 | nan [0%] | 0.446 | 0.33 | 2.68 | 17.8% | tipped over in flight (44) |
| push | PPO-dr-s2 | 100 | 14.0% [8.5%, 22.1%] | 15.38 | 0.387 | nan [0%] | 0.306 | 0.58 | 3.04 | 18.9% | tipped over in flight (47) |
| push | PPO-nominal-s0 | 100 | 12.0% [7.0%, 19.8%] | 13.95 | 0.469 | nan [0%] | 0.800 | 0.66 | 2.57 | 19.4% | ground contact during hold (33) |
| push | PPO-nominal-s1 | 100 | 20.0% [13.3%, 28.9%] | 13.93 | 0.431 | nan [0%] | 0.592 | 0.34 | 2.52 | 18.8% | tipped over in flight (36) |
| push | PPO-nominal-s2 | 100 | 18.0% [11.7%, 26.7%] | 14.59 | 0.420 | nan [0%] | 0.322 | 0.73 | 2.91 | 21.2% | tipped over in flight (48) |
| wind | LQR | 100 | 82.0% [73.3%, 88.3%] | 5.54 | 0.267 | 3.21 [32%] | 0.136 | 0.25 | 1.59 | 0.0% | sideways touchdown (9) |
| wind | PID | 100 | 89.0% [81.4%, 93.7%] | 5.16 | 0.242 | 1.64 [35%] | 0.102 | 0.24 | 2.33 | 1.8% | tilted touchdown (6) |
| wind | PPO-dr-s0 | 100 | 35.0% [26.4%, 44.7%] | 4.90 | 0.705 | 4.16 [8%] | 0.696 | 0.36 | 1.88 | 0.0% | sideways touchdown (33) |
| wind | PPO-dr-s1 | 100 | 23.0% [15.8%, 32.2%] | 5.31 | 0.752 | 4.77 [2%] | 0.958 | 0.30 | 1.65 | 0.0% | landed off target (26) |
| wind | PPO-dr-s2 | 100 | 27.0% [19.3%, 36.4%] | 6.00 | 0.587 | nan [0%] | 0.522 | 0.50 | 2.02 | 1.2% | sideways touchdown (26) |
| wind | PPO-nominal-s0 | 100 | 27.0% [19.3%, 36.4%] | 5.19 | 0.787 | nan [0%] | 0.770 | 0.39 | 1.43 | 0.0% | landed off target (25) |
| wind | PPO-nominal-s1 | 100 | 18.0% [11.7%, 26.7%] | 4.24 | 1.029 | 4.15 [3%] | 1.077 | 0.28 | 1.44 | 0.0% | no touchdown before time limit (26) |
| wind | PPO-nominal-s2 | 100 | 20.0% [13.3%, 28.9%] | 5.18 | 0.710 | nan [0%] | 0.863 | 0.37 | 1.60 | 0.0% | ground contact during hold (31) |
| sensor_noise | LQR | 100 | 90.0% [82.6%, 94.5%] | 2.49 | 0.115 | 4.06 [36%] | 0.098 | 0.32 | 1.49 | 0.0% | sideways touchdown (9) |
| sensor_noise | PID | 100 | 97.0% [91.5%, 99.0%] | 2.11 | 0.105 | 3.69 [62%] | 0.072 | 0.27 | 3.78 | 26.0% | sideways touchdown (3) |
| sensor_noise | PPO-dr-s0 | 100 | 59.0% [49.2%, 68.1%] | 1.99 | 0.223 | 4.51 [33%] | 0.345 | 0.40 | 2.16 | 0.3% | landed off target (16) |
| sensor_noise | PPO-dr-s1 | 100 | 66.0% [56.3%, 74.5%] | 2.71 | 0.389 | nan [0%] | 0.422 | 0.38 | 1.59 | 0.0% | landed off target (22) |
| sensor_noise | PPO-dr-s2 | 100 | 50.0% [40.4%, 59.6%] | 2.19 | 0.262 | nan [0%] | 0.329 | 0.53 | 2.03 | 2.5% | hard touchdown (25) |
| sensor_noise | PPO-nominal-s0 | 100 | 41.0% [31.9%, 50.8%] | 1.55 | 0.330 | nan [0%] | 0.361 | 0.47 | 0.89 | 0.2% | landed off target (26) |
| sensor_noise | PPO-nominal-s1 | 100 | 51.0% [41.3%, 60.6%] | 1.52 | 0.280 | 4.52 [5%] | 0.431 | 0.33 | 1.01 | 0.0% | landed off target (32) |
| sensor_noise | PPO-nominal-s2 | 100 | 56.0% [46.2%, 65.3%] | 2.09 | 0.387 | nan [0%] | 0.283 | 0.46 | 1.45 | 0.0% | hard touchdown (22) |
| slow_servo | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.19 | 0.035 | 0.00 [100%] | 0.019 | 0.24 | 0.92 | 0.0% |  |
| slow_servo | PID | 100 | 95.0% [88.8%, 97.8%] | 1.03 | 0.032 | 0.00 [95%] | 0.019 | 0.25 | 3.95 | 26.9% | tilt over 30 deg in flight (3) |
| slow_servo | PPO-dr-s0 | 100 | 82.0% [73.3%, 88.3%] | 1.68 | 0.168 | 3.11 [29%] | 0.166 | 0.39 | 3.32 | 2.4% | hard touchdown (17) |
| slow_servo | PPO-dr-s1 | 100 | 93.0% [86.3%, 96.6%] | 2.63 | 0.358 | nan [0%] | 0.391 | 0.36 | 3.44 | 3.5% | hard touchdown (7) |
| slow_servo | PPO-dr-s2 | 100 | 100.0% [96.3%, 100.0%] | 1.11 | 0.213 | nan [0%] | 0.269 | 0.49 | 1.55 | 1.0% |  |
| slow_servo | PPO-nominal-s0 | 100 | 96.0% [90.2%, 98.4%] | 1.02 | 0.284 | nan [0%] | 0.276 | 0.44 | 1.25 | 0.3% | hard touchdown (4) |
| slow_servo | PPO-nominal-s1 | 100 | 78.0% [68.9%, 85.0%] | 1.00 | 0.249 | nan [0%] | 0.327 | 0.29 | 1.52 | 0.0% | hard touchdown (12) |
| slow_servo | PPO-nominal-s2 | 100 | 100.0% [96.3%, 100.0%] | 1.10 | 0.361 | nan [0%] | 0.259 | 0.43 | 1.22 | 0.0% |  |
| mass_error | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.03 | 0.044 | 0.00 [100%] | 0.019 | 0.24 | 0.62 | 0.0% |  |
| mass_error | PID | 100 | 100.0% [96.3%, 100.0%] | 0.81 | 0.165 | 3.20 [86%] | 0.016 | 0.24 | 1.82 | 0.5% |  |
| mass_error | PPO-dr-s0 | 100 | 100.0% [96.3%, 100.0%] | 1.23 | 0.180 | 3.02 [14%] | 0.188 | 0.33 | 1.68 | 0.0% |  |
| mass_error | PPO-dr-s1 | 100 | 76.0% [66.8%, 83.3%] | 2.41 | 0.378 | nan [0%] | 0.412 | 0.33 | 0.98 | 0.0% | landed off target (24) |
| mass_error | PPO-dr-s2 | 100 | 94.0% [87.5%, 97.2%] | 1.08 | 0.201 | 0.00 [8%] | 0.274 | 0.46 | 1.32 | 1.1% | landed off target (6) |
| mass_error | PPO-nominal-s0 | 100 | 94.0% [87.5%, 97.2%] | 0.80 | 0.288 | nan [0%] | 0.269 | 0.44 | 0.55 | 0.3% | landed off target (6) |
| mass_error | PPO-nominal-s1 | 100 | 98.0% [93.0%, 99.4%] | 0.80 | 0.255 | 3.54 [2%] | 0.300 | 0.27 | 0.54 | 0.0% | landed off target (2) |
| mass_error | PPO-nominal-s2 | 100 | 81.0% [72.2%, 87.5%] | 0.95 | 0.350 | nan [0%] | 0.257 | 0.39 | 0.72 | 0.0% | ground contact during hold (19) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
