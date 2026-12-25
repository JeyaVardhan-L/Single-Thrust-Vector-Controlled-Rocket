| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.12 | 0.061 | 0.00 [99%] | 0.069 | 0.29 | 0.93 | 0.0% |  |
| nominal | PID | 100 | 100.0% [96.3%, 100.0%] | 0.85 | 0.075 | 0.00 [100%] | 0.057 | 0.28 | 0.65 | 0.0% |  |
| nominal | PPO-dr-s0 | 100 | 64.0% [54.2%, 72.7%] | 1.29 | 0.271 | nan [0%] | 0.321 | 0.52 | 0.89 | 0.0% | sideways touchdown (19) |
| nominal | PPO-dr-s1 | 100 | 18.0% [11.7%, 26.7%] | 1.66 | 0.473 | nan [0%] | 0.584 | 0.46 | 0.64 | 0.0% | landed off target (77) |
| nominal | PPO-dr-s2 | 100 | 7.0% [3.4%, 13.7%] | 1.21 | 0.278 | 3.94 [7%] | 2.283 | 0.17 | 0.40 | 0.0% | no touchdown before time limit (63) |
| nominal | PPO-nominal-s0 | 100 | 100.0% [96.3%, 100.0%] | 1.00 | 0.318 | nan [0%] | 0.182 | 0.29 | 1.41 | 0.0% |  |
| nominal | PPO-nominal-s1 | 100 | 88.0% [80.2%, 93.0%] | 1.23 | 0.199 | 4.91 [1%] | 0.284 | 0.48 | 0.66 | 0.0% | landed off target (7) |
| nominal | PPO-nominal-s2 | 100 | 74.0% [64.6%, 81.6%] | 0.98 | 0.256 | nan [0%] | 0.382 | 0.35 | 0.59 | 0.0% | landed off target (24) |
| initial_tilt | LQR | 100 | 69.0% [59.4%, 77.2%] | 6.72 | 0.245 | 4.43 [72%] | 0.110 | 0.30 | 2.07 | 11.6% | sideways touchdown (19) |
| initial_tilt | PID | 100 | 94.0% [87.5%, 97.2%] | 5.38 | 0.350 | 3.51 [81%] | 0.171 | 0.28 | 1.57 | 6.6% | sideways touchdown (4) |
| initial_tilt | PPO-dr-s0 | 100 | 11.0% [6.3%, 18.6%] | 7.06 | 0.672 | nan [0%] | 0.639 | 0.48 | 1.22 | 1.6% | sideways touchdown (57) |
| initial_tilt | PPO-dr-s1 | 100 | 16.0% [10.1%, 24.4%] | 6.86 | 0.587 | nan [0%] | 0.626 | 0.47 | 1.54 | 1.8% | landed off target (50) |
| initial_tilt | PPO-dr-s2 | 100 | 5.0% [2.2%, 11.2%] | 6.81 | 0.755 | 4.71 [2%] | 1.915 | 0.49 | 0.96 | 0.6% | sideways touchdown (34) |
| initial_tilt | PPO-nominal-s0 | 100 | 13.0% [7.8%, 21.0%] | 6.37 | 0.689 | nan [0%] | 0.781 | 0.50 | 1.78 | 6.5% | sideways touchdown (30) |
| initial_tilt | PPO-nominal-s1 | 100 | 36.0% [27.3%, 45.8%] | 6.08 | 0.490 | nan [0%] | 0.706 | 0.42 | 1.80 | 5.8% | landed off target (35) |
| initial_tilt | PPO-nominal-s2 | 100 | 11.0% [6.3%, 18.6%] | 6.13 | 0.655 | 4.73 [1%] | 0.700 | 0.38 | 1.56 | 4.4% | landed off target (31) |
| push | LQR | 100 | 22.0% [15.0%, 31.1%] | 15.96 | 0.446 | 3.22 [13%] | 0.383 | 0.31 | 2.90 | 20.6% | tipped over in flight (58) |
| push | PID | 100 | 24.0% [16.7%, 33.2%] | 14.69 | 0.552 | 2.24 [13%] | 0.428 | 0.26 | 2.16 | 14.1% | tilt over 30 deg in flight (31) |
| push | PPO-dr-s0 | 100 | 3.0% [1.0%, 8.5%] | 14.84 | 0.535 | nan [0%] | 0.960 | 0.77 | 2.37 | 16.9% | tipped over in flight (40) |
| push | PPO-dr-s1 | 100 | 9.0% [4.8%, 16.2%] | 15.61 | 0.453 | nan [0%] | 0.601 | 0.49 | 2.48 | 18.8% | tipped over in flight (52) |
| push | PPO-dr-s2 | 100 | 0.0% [0.0%, 3.7%] | 14.78 | 0.399 | nan [0%] | 2.566 | 1.26 | 2.60 | 16.5% | tipped over in flight (39) |
| push | PPO-nominal-s0 | 100 | 5.0% [2.2%, 11.2%] | 14.38 | 0.476 | nan [0%] | 1.446 | 0.90 | 2.78 | 18.3% | ground contact during hold (37) |
| push | PPO-nominal-s1 | 100 | 13.0% [7.8%, 21.0%] | 14.81 | 0.296 | nan [0%] | 0.822 | 0.55 | 2.65 | 18.5% | tipped over in flight (43) |
| push | PPO-nominal-s2 | 100 | 12.0% [7.0%, 19.8%] | 15.24 | 0.287 | 3.45 [1%] | 0.602 | 0.58 | 2.80 | 20.5% | tipped over in flight (53) |
| wind | LQR | 100 | 86.0% [77.9%, 91.5%] | 3.52 | 0.257 | 2.98 [28%] | 0.161 | 0.29 | 1.12 | 0.0% | sideways touchdown (10) |
| wind | PID | 100 | 88.0% [80.2%, 93.0%] | 3.30 | 0.396 | 2.57 [22%] | 0.176 | 0.27 | 0.91 | 0.0% | sideways touchdown (7) |
| wind | PPO-dr-s0 | 100 | 29.0% [21.0%, 38.5%] | 3.65 | 0.571 | 4.05 [3%] | 0.625 | 0.48 | 1.05 | 0.0% | no touchdown before time limit (23) |
| wind | PPO-dr-s1 | 100 | 26.0% [18.4%, 35.4%] | 3.68 | 0.597 | nan [0%] | 0.567 | 0.45 | 0.89 | 0.0% | landed off target (37) |
| wind | PPO-dr-s2 | 100 | 8.0% [4.1%, 15.0%] | 2.99 | 0.696 | 4.57 [9%] | 2.814 | 0.55 | 0.69 | 0.0% | hard touchdown (26) |
| wind | PPO-nominal-s0 | 100 | 25.0% [17.5%, 34.3%] | 3.14 | 0.616 | nan [0%] | 0.829 | 0.36 | 1.38 | 0.0% | ground contact during hold (27) |
| wind | PPO-nominal-s1 | 100 | 19.0% [12.5%, 27.8%] | 3.27 | 0.636 | nan [0%] | 1.137 | 0.43 | 0.83 | 0.0% | landed off target (36) |
| wind | PPO-nominal-s2 | 100 | 11.0% [6.3%, 18.6%] | 2.75 | 0.754 | 4.35 [2%] | 1.403 | 0.44 | 0.78 | 0.0% | hard touchdown (26) |
| sensor_noise | LQR | 100 | 38.0% [29.1%, 47.8%] | 2.65 | 0.209 | 4.71 [13%] | 0.311 | 0.38 | 2.08 | 3.1% | sideways touchdown (45) |
| sensor_noise | PID | 100 | 35.0% [26.4%, 44.7%] | 2.13 | 0.246 | 4.74 [19%] | 0.362 | 0.39 | 1.37 | 0.0% | sideways touchdown (42) |
| sensor_noise | PPO-dr-s0 | 100 | 13.0% [7.8%, 21.0%] | 2.27 | 0.366 | 4.79 [1%] | 0.446 | 0.48 | 1.23 | 0.0% | sideways touchdown (53) |
| sensor_noise | PPO-dr-s1 | 100 | 9.0% [4.8%, 16.2%] | 2.96 | 0.492 | nan [0%] | 0.612 | 0.56 | 1.19 | 0.0% | hard touchdown (44) |
| sensor_noise | PPO-dr-s2 | 100 | 3.0% [1.0%, 8.5%] | 2.11 | 0.399 | 4.27 [5%] | 1.033 | 0.62 | 0.73 | 0.0% | hard touchdown (39) |
| sensor_noise | PPO-nominal-s0 | 100 | 18.0% [11.7%, 26.7%] | 2.07 | 0.434 | 4.98 [1%] | 0.589 | 0.42 | 1.77 | 0.0% | sideways touchdown (30) |
| sensor_noise | PPO-nominal-s1 | 100 | 29.0% [21.0%, 38.5%] | 2.47 | 0.331 | nan [0%] | 0.484 | 0.54 | 1.23 | 0.0% | hard touchdown (35) |
| sensor_noise | PPO-nominal-s2 | 100 | 13.0% [7.8%, 21.0%] | 2.17 | 0.420 | 4.82 [5%] | 0.631 | 0.59 | 1.16 | 0.0% | hard touchdown (46) |
| slow_servo | LQR | 100 | 86.0% [77.9%, 91.5%] | 1.45 | 0.064 | 0.00 [85%] | 0.075 | 0.30 | 1.90 | 0.1% | sideways touchdown (6) |
| slow_servo | PID | 100 | 100.0% [96.3%, 100.0%] | 1.06 | 0.076 | 0.00 [98%] | 0.056 | 0.27 | 1.30 | 0.0% |  |
| slow_servo | PPO-dr-s0 | 100 | 63.0% [53.2%, 71.8%] | 1.69 | 0.288 | nan [0%] | 0.319 | 0.53 | 2.39 | 0.0% | hard touchdown (21) |
| slow_servo | PPO-dr-s1 | 100 | 17.0% [10.9%, 25.5%] | 2.12 | 0.471 | nan [0%] | 0.583 | 0.49 | 1.31 | 0.0% | landed off target (49) |
| slow_servo | PPO-dr-s2 | 100 | 4.0% [1.6%, 9.8%] | 1.43 | 0.268 | 3.99 [8%] | 2.395 | 0.20 | 0.61 | 0.0% | no touchdown before time limit (62) |
| slow_servo | PPO-nominal-s0 | 100 | 81.0% [72.2%, 87.5%] | 1.83 | 0.332 | nan [0%] | 0.181 | 0.34 | 3.62 | 14.2% | sideways touchdown (12) |
| slow_servo | PPO-nominal-s1 | 100 | 83.0% [74.5%, 89.1%] | 1.57 | 0.194 | nan [0%] | 0.316 | 0.51 | 1.11 | 0.0% | hard touchdown (11) |
| slow_servo | PPO-nominal-s2 | 100 | 62.0% [52.2%, 70.9%] | 1.51 | 0.263 | 4.97 [1%] | 0.406 | 0.35 | 1.31 | 0.0% | landed off target (25) |
| mass_error | LQR | 100 | 100.0% [96.3%, 100.0%] | 1.13 | 0.080 | 0.00 [98%] | 0.066 | 0.28 | 0.94 | 0.0% |  |
| mass_error | PID | 100 | 100.0% [96.3%, 100.0%] | 0.85 | 0.187 | 3.93 [89%] | 0.057 | 0.26 | 0.68 | 0.0% |  |
| mass_error | PPO-dr-s0 | 100 | 63.0% [53.2%, 71.8%] | 1.32 | 0.301 | nan [0%] | 0.340 | 0.48 | 0.90 | 0.0% | sideways touchdown (19) |
| mass_error | PPO-dr-s1 | 100 | 42.0% [32.8%, 51.8%] | 1.74 | 0.520 | nan [0%] | 0.350 | 0.41 | 0.66 | 0.0% | no touchdown before time limit (36) |
| mass_error | PPO-dr-s2 | 100 | 6.0% [2.8%, 12.5%] | 1.14 | 0.285 | 4.58 [12%] | 1.415 | 0.33 | 0.42 | 0.0% | no touchdown before time limit (40) |
| mass_error | PPO-nominal-s0 | 100 | 77.0% [67.8%, 84.2%] | 1.05 | 0.310 | 4.19 [11%] | 0.285 | 0.34 | 1.37 | 0.0% | ground contact during hold (17) |
| mass_error | PPO-nominal-s1 | 100 | 28.0% [20.1%, 37.5%] | 1.34 | 0.460 | 2.40 [2%] | 0.521 | 0.28 | 0.64 | 0.0% | no touchdown before time limit (32) |
| mass_error | PPO-nominal-s2 | 100 | 60.0% [50.2%, 69.1%] | 1.02 | 0.270 | 1.20 [11%] | 0.398 | 0.31 | 0.60 | 0.0% | landed off target (37) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
