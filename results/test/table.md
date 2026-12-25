| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | Main failure |
|---|---|---|---|---|---|---|---|---|---|---|---|
| nominal | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.12 | 0.059 | 0.00 [98%] | 0.057 | 0.29 | 0.94 | 0.0% |  |
| nominal | PID | 200 | 100.0% [98.1%, 100.0%] | 0.86 | 0.069 | 0.00 [100%] | 0.052 | 0.27 | 0.66 | 0.0% |  |
| nominal | PPO | 200 | 97.0% [93.6%, 98.6%] | 0.99 | 0.307 | nan [0%] | 0.175 | 0.31 | 1.42 | 0.0% | sideways touchdown (4) |
| initial_tilt | LQR | 200 | 73.0% [66.5%, 78.7%] | 6.06 | 0.234 | 4.29 [68%] | 0.103 | 0.30 | 2.00 | 10.1% | sideways touchdown (35) |
| initial_tilt | PID | 200 | 96.0% [92.3%, 98.0%] | 5.15 | 0.334 | 3.46 [84%] | 0.126 | 0.27 | 1.51 | 5.8% | sideways touchdown (7) |
| initial_tilt | PPO | 200 | 19.0% [14.2%, 25.0%] | 6.26 | 0.686 | nan [0%] | 0.683 | 0.52 | 1.79 | 5.4% | sideways touchdown (49) |
| push | LQR | 200 | 17.5% [12.9%, 23.4%] | 17.66 | 0.806 | 3.39 [10%] | 0.493 | 0.30 | 3.11 | 23.9% | tipped over in flight (115) |
| push | PID | 200 | 20.0% [15.0%, 26.1%] | 15.23 | 1.390 | 2.28 [10%] | 0.481 | 0.27 | 2.20 | 14.3% | tilt over 30 deg in flight (78) |
| push | PPO | 200 | 4.0% [2.0%, 7.7%] | 15.17 | 0.506 | nan [0%] | 1.457 | 0.96 | 2.88 | 20.8% | ground contact during hold (96) |
| wind | LQR | 200 | 84.0% [78.3%, 88.4%] | 3.15 | 0.238 | 3.33 [32%] | 0.174 | 0.30 | 1.13 | 0.0% | sideways touchdown (14) |
| wind | PID | 200 | 85.0% [79.4%, 89.3%] | 2.84 | 0.346 | 3.85 [20%] | 0.194 | 0.27 | 0.90 | 0.0% | sideways touchdown (14) |
| wind | PPO | 200 | 28.0% [22.2%, 34.6%] | 2.93 | 0.587 | nan [0%] | 0.670 | 0.37 | 1.32 | 0.0% | ground contact during hold (37) |
| sensor_noise | LQR | 200 | 35.0% [28.7%, 41.8%] | 2.59 | 0.199 | 4.75 [14%] | 0.310 | 0.33 | 2.02 | 2.4% | sideways touchdown (100) |
| sensor_noise | PID | 200 | 36.0% [29.7%, 42.9%] | 1.99 | 0.227 | 4.61 [20%] | 0.343 | 0.31 | 1.34 | 0.0% | sideways touchdown (78) |
| sensor_noise | PPO | 200 | 20.0% [15.0%, 26.1%] | 2.04 | 0.401 | 4.99 [0%] | 0.534 | 0.46 | 1.75 | 0.0% | sideways touchdown (65) |
| slow_servo | LQR | 200 | 84.5% [78.8%, 88.9%] | 1.53 | 0.060 | 0.00 [82%] | 0.068 | 0.30 | 2.01 | 0.1% | tilt over 30 deg in flight (13) |
| slow_servo | PID | 200 | 98.5% [95.7%, 99.5%] | 1.06 | 0.068 | 0.00 [96%] | 0.053 | 0.27 | 1.39 | 0.0% | sideways touchdown (2) |
| slow_servo | PPO | 200 | 79.0% [72.8%, 84.1%] | 1.90 | 0.327 | nan [0%] | 0.194 | 0.34 | 3.82 | 20.1% | sideways touchdown (26) |
| mass_error | LQR | 200 | 100.0% [98.1%, 100.0%] | 1.13 | 0.077 | 0.00 [98%] | 0.059 | 0.29 | 0.93 | 0.0% |  |
| mass_error | PID | 200 | 100.0% [98.1%, 100.0%] | 0.85 | 0.167 | 3.60 [88%] | 0.050 | 0.26 | 0.67 | 0.0% |  |
| mass_error | PPO | 200 | 78.0% [71.8%, 83.2%] | 1.04 | 0.282 | 3.93 [6%] | 0.280 | 0.31 | 1.43 | 0.0% | ground contact during hold (32) |

Medians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; recovery time over episodes that recovered, with the fraction that recovered in brackets).
