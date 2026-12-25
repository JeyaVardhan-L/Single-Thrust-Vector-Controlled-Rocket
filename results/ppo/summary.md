# PPO on the tuning seeds

Written by `uv run python -m tvcsim.rl.report`. Tuning seeds 0 to 99 only;
the held-out seeds are not used in Phase 3. Success rate per scenario (100 episodes each).

| Controller | nominal | initial_tilt | push | wind | sensor_noise | slow_servo | mass_error | all (700) |
|---|---|---|---|---|---|---|---|---|
| LQR | 100 | 69 | 22 | 86 | 38 | 86 | 100 | 71.6 [68.1, 74.8] |
| PID | 100 | 94 | 24 | 88 | 35 | 100 | 100 | 77.3 [74.0, 80.2] |
| PPO-dr-s0 | 64 | 11 | 3 | 29 | 13 | 63 | 63 | 35.1 [31.7, 38.8] |
| PPO-dr-s1 | 18 | 16 | 9 | 26 | 9 | 17 | 42 | 19.6 [16.8, 22.7] |
| PPO-dr-s2 | 7 | 5 | 0 | 8 | 3 | 4 | 6 | 4.7 [3.4, 6.5] |
| **PPO-nominal-s0** (selected) | 100 | 13 | 5 | 25 | 18 | 81 | 77 | 45.6 [41.9, 49.3] |
| PPO-nominal-s1 | 88 | 36 | 13 | 19 | 29 | 83 | 28 | 42.3 [38.7, 46.0] |
| PPO-nominal-s2 | 74 | 11 | 12 | 11 | 13 | 62 | 60 | 34.7 [31.3, 38.3] |

## With and without domain randomisation

Mean over the three seeds of each condition, success in percentage points. The randomised policies
continue from the nominal ones, so they have also had 4 M more training steps.

| Scenario | nominal only (mean, min to max) | with randomisation (mean, min to max) | difference |
|---|---|---|---|
| nominal | 87.3 (74 to 100) | 29.7 (7 to 64) | -57.7 |
| initial_tilt | 20.0 (11 to 36) | 10.7 (5 to 16) | -9.3 |
| push | 10.0 (5 to 13) | 4.0 (0 to 9) | -6.0 |
| wind | 18.3 (11 to 25) | 21.0 (8 to 29) | +2.7 |
| sensor_noise | 20.0 (13 to 29) | 8.3 (3 to 13) | -11.7 |
| slow_servo | 75.3 (62 to 83) | 28.0 (4 to 63) | -47.3 |
| mass_error | 55.0 (28 to 77) | 37.0 (6 to 63) | -18.0 |
| all | 40.9 (35 to 46) | 19.8 (5 to 35) | -21.0 |

## Failure modes of the selected policy (PPO-nominal-s0)

| Scenario | Failures | Main reasons |
|---|---|---|
| nominal | 0 |  |
| initial_tilt | 87 | sideways touchdown (30), hard touchdown (23), ground contact during hold (20), landed off target (5), tilt over 30 deg in flight (5), no touchdown before time limit (4) |
| push | 95 | ground contact during hold (37), tipped over in flight (34), sideways touchdown (11), landed off target (7), hard touchdown (5), tilt over 30 deg in flight (1) |
| wind | 75 | ground contact during hold (27), sideways touchdown (17), no touchdown before time limit (13), landed off target (11), hard touchdown (5), tilt over 30 deg in flight (1), tipped over in flight (1) |
| sensor_noise | 82 | sideways touchdown (30), hard touchdown (22), ground contact during hold (19), landed off target (10), no touchdown before time limit (1) |
| slow_servo | 19 | sideways touchdown (12), ground contact during hold (2), hard touchdown (2), landed off target (1), tilted touchdown (1), tilt over 30 deg in flight (1) |
| mass_error | 23 | ground contact during hold (17), hard touchdown (4), landed off target (1), sideways touchdown (1) |

## Example failures

For each scenario, the lowest tuning seed where the selected policy fails
and PID succeeds, flown by both.

- [initial_tilt, seed 0](failure_initial_tilt_0.png): PID: success=True  max tilt 18.9 deg; PPO-nominal-s0: success=False sideways touchdown max tilt 18.9 deg
- [push, seed 0](failure_push_0.png): PID: success=True  max tilt 7.1 deg; PPO-nominal-s0: success=False sideways touchdown max tilt 6.4 deg
- [wind, seed 0](failure_wind_0.png): PID: success=True  max tilt 10.1 deg; PPO-nominal-s0: success=False ground contact during hold max tilt 8.7 deg
- [sensor_noise, seed 3](failure_sensor_noise_3.png): PID: success=True  max tilt 4.4 deg; PPO-nominal-s0: success=False sideways touchdown max tilt 4.4 deg
- [slow_servo, seed 10](failure_slow_servo_10.png): PID: success=True  max tilt 2.2 deg; PPO-nominal-s0: success=False ground contact during hold max tilt 15.7 deg
- [mass_error, seed 0](failure_mass_error_0.png): PID: success=True  max tilt 1.6 deg; PPO-nominal-s0: success=False ground contact during hold max tilt 2.3 deg
