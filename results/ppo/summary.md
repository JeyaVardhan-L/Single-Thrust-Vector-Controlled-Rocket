# PPO on the tuning seeds

Written by `uv run python -m tvcsim.rl.report`. Tuning seeds 0 to 99 only;
the held-out seeds are not used in Phase 3. Success rate per scenario (100 episodes each).

| Controller | nominal | initial_tilt | push | wind | sensor_noise | slow_servo | mass_error | all (700) |
|---|---|---|---|---|---|---|---|---|
| LQR | 100 | 86 | 29 | 82 | 90 | 100 | 100 | 83.9 [80.9, 86.4] |
| PID | 100 | 98 | 49 | 89 | 97 | 95 | 100 | 89.7 [87.2, 91.8] |
| PPO-dr-s0 | 100 | 58 | 16 | 35 | 59 | 82 | 100 | 64.3 [60.7, 67.7] |
| **PPO-dr-s1** (selected) | 100 | 70 | 29 | 23 | 66 | 93 | 76 | 65.3 [61.7, 68.7] |
| PPO-dr-s2 | 100 | 32 | 14 | 27 | 50 | 100 | 94 | 59.6 [55.9, 63.1] |
| PPO-nominal-s0 | 100 | 63 | 12 | 27 | 41 | 96 | 94 | 61.9 [58.2, 65.4] |
| PPO-nominal-s1 | 100 | 47 | 20 | 18 | 51 | 78 | 98 | 58.9 [55.2, 62.4] |
| PPO-nominal-s2 | 100 | 28 | 18 | 20 | 56 | 100 | 81 | 57.6 [53.9, 61.2] |

## With and without domain randomisation

Mean over the three seeds of each condition, success in percentage points. The randomised policies
continue from the nominal ones, so they have also had 4 M more training steps.

| Scenario | nominal only (mean, min to max) | with randomisation (mean, min to max) | difference |
|---|---|---|---|
| nominal | 100.0 (100 to 100) | 100.0 (100 to 100) | +0.0 |
| initial_tilt | 46.0 (28 to 63) | 53.3 (32 to 70) | +7.3 |
| push | 16.7 (12 to 20) | 19.7 (14 to 29) | +3.0 |
| wind | 21.7 (18 to 27) | 28.3 (23 to 35) | +6.7 |
| sensor_noise | 49.3 (41 to 56) | 58.3 (50 to 66) | +9.0 |
| slow_servo | 91.3 (78 to 100) | 91.7 (82 to 100) | +0.3 |
| mass_error | 91.0 (81 to 98) | 90.0 (76 to 100) | -1.0 |
| all | 59.4 (58 to 62) | 63.0 (60 to 65) | +3.6 |

## Failure modes of the selected policy (PPO-dr-s1)

| Scenario | Failures | Main reasons |
|---|---|---|
| nominal | 0 |  |
| initial_tilt | 30 | landed off target (28), ground contact during hold (1), tilt over 30 deg in flight (1) |
| push | 71 | tipped over in flight (44), ground contact during hold (15), landed off target (9), tilt over 30 deg in flight (3) |
| wind | 77 | landed off target (26), sideways touchdown (26), no touchdown before time limit (19), tilted touchdown (2), tipped over in flight (2), tilt over 30 deg in flight (1), ground contact during hold (1) |
| sensor_noise | 34 | landed off target (22), sideways touchdown (7), hard touchdown (5) |
| slow_servo | 7 | hard touchdown (7) |
| mass_error | 24 | landed off target (24) |

## Example failures

For each scenario, the lowest tuning seed where the selected policy fails
and PID succeeds, flown by both.

- [initial_tilt, seed 0](failure_initial_tilt_0.png): PID: success=True  max tilt 18.9 deg; PPO-dr-s1: success=False landed off target max tilt 18.9 deg
- [push, seed 2](failure_push_2.png): PID: success=True  max tilt 15.5 deg; PPO-dr-s1: success=False ground contact during hold max tilt 36.1 deg
- [wind, seed 0](failure_wind_0.png): PID: success=True  max tilt 13.6 deg; PPO-dr-s1: success=False landed off target max tilt 14.7 deg
- [sensor_noise, seed 4](failure_sensor_noise_4.png): PID: success=True  max tilt 3.3 deg; PPO-dr-s1: success=False landed off target max tilt 4.8 deg
- [slow_servo, seed 20](failure_slow_servo_20.png): PID: success=True  max tilt 4.8 deg; PPO-dr-s1: success=False hard touchdown max tilt 7.7 deg
- [mass_error, seed 9](failure_mass_error_9.png): PID: success=True  max tilt 1.8 deg; PPO-dr-s1: success=False landed off target max tilt 3.0 deg
