# PPO on the tuning seeds

Written by `uv run python -m tvcsim.rl.report`. Tuning seeds 0 to 99 only;
the held-out seeds are not used in Phase 3. Success rate per scenario (100 episodes each).

| Controller | nominal | initial_tilt | push | wind | sensor_noise | slow_servo | mass_error | all (700) |
|---|---|---|---|---|---|---|---|---|
| LQR | 100 | 95 | 28 | 97 | 77 | 100 | 100 | 85.3 [82.5, 87.7] |
| PID | 100 | 98 | 44 | 99 | 84 | 100 | 100 | 89.3 [86.8, 91.4] |
| PPO-dr-s0 | 59 | 18 | 1 | 23 | 12 | 57 | 46 | 30.9 [27.5, 34.4] |
| PPO-dr-s1 | 78 | 53 | 15 | 22 | 15 | 79 | 61 | 46.1 [42.5, 49.8] |
| **PPO-dr-s2** (selected) | 99 | 53 | 11 | 45 | 36 | 76 | 96 | 59.4 [55.7, 63.0] |
| PPO-nominal-s0 | 36 | 18 | 2 | 22 | 16 | 46 | 37 | 25.3 [22.2, 28.6] |
| PPO-nominal-s1 | 66 | 7 | 1 | 11 | 16 | 73 | 38 | 30.3 [27.0, 33.8] |
| PPO-nominal-s2 | 85 | 62 | 13 | 37 | 39 | 76 | 81 | 56.1 [52.4, 59.8] |

## With and without domain randomisation

Mean over the three seeds of each condition, success in percentage points. The randomised policies
continue from the nominal ones, so they have also had 4 M more training steps.

| Scenario | nominal only (mean, min to max) | with randomisation (mean, min to max) | difference |
|---|---|---|---|
| nominal | 62.3 (36 to 85) | 78.7 (59 to 99) | +16.3 |
| initial_tilt | 29.0 (7 to 62) | 41.3 (18 to 53) | +12.3 |
| push | 5.3 (1 to 13) | 9.0 (1 to 15) | +3.7 |
| wind | 23.3 (11 to 37) | 30.0 (22 to 45) | +6.7 |
| sensor_noise | 23.7 (16 to 39) | 21.0 (12 to 36) | -2.7 |
| slow_servo | 65.0 (46 to 76) | 70.7 (57 to 79) | +5.7 |
| mass_error | 52.0 (37 to 81) | 67.7 (46 to 96) | +15.7 |
| all | 37.2 (25 to 56) | 45.5 (31 to 59) | +8.2 |

## Failure modes of the selected policy (PPO-dr-s2)

| Scenario | Failures | Main reasons |
|---|---|---|
| nominal | 1 | sideways touchdown (1) |
| initial_tilt | 47 | hard touchdown (29), landed off target (10), sideways touchdown (5), ground contact during hold (2), tilt over 30 deg in flight (1) |
| push | 89 | tipped over in flight (45), ground contact during hold (24), landed off target (11), hard touchdown (6), tilt over 30 deg in flight (3) |
| wind | 55 | hard touchdown (20), landed off target (18), sideways touchdown (12), tilted touchdown (3), ground contact during hold (2) |
| sensor_noise | 64 | hard touchdown (30), sideways touchdown (24), landed off target (9), tilted touchdown (1) |
| slow_servo | 24 | hard touchdown (14), sideways touchdown (10) |
| mass_error | 4 | sideways touchdown (4) |

## Example failures

For each scenario, the lowest tuning seed where the selected policy fails
and PID succeeds, flown by both.

- [nominal, seed 83](failure_nominal_83.png): PID: success=True  max tilt 3.0 deg; PPO-dr-s2: success=False sideways touchdown max tilt 4.3 deg
- [initial_tilt, seed 0](failure_initial_tilt_0.png): PID: success=True  max tilt 18.9 deg; PPO-dr-s2: success=False sideways touchdown max tilt 18.9 deg
- [push, seed 2](failure_push_2.png): PID: success=True  max tilt 19.5 deg; PPO-dr-s2: success=False tipped over in flight max tilt 60.0 deg
- [wind, seed 0](failure_wind_0.png): PID: success=True  max tilt 9.3 deg; PPO-dr-s2: success=False landed off target max tilt 12.0 deg
- [sensor_noise, seed 0](failure_sensor_noise_0.png): PID: success=True  max tilt 4.1 deg; PPO-dr-s2: success=False hard touchdown max tilt 6.0 deg
- [slow_servo, seed 4](failure_slow_servo_4.png): PID: success=True  max tilt 2.7 deg; PPO-dr-s2: success=False sideways touchdown max tilt 13.1 deg
- [mass_error, seed 18](failure_mass_error_18.png): PID: success=True  max tilt 2.2 deg; PPO-dr-s2: success=False sideways touchdown max tilt 8.5 deg
