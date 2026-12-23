# Exercises

Short stubs where you rebuild the core parts yourself. Each folder has a file to fill in and a test that checks it
against the reference implementation in `tvcsim/`. They are not part of the main test run.

| Folder | What you rebuild | Background |
|---|---|---|
| `phase_1/` | the physics equations (thrust direction, torque, free fall, servo lag) | `docs/learn/phase-1.md` |
| `phase_2/` | PID with anti-windup, the single-axis model, ZOH and the LQR Riccati iteration | `docs/learn/phase-2.md` |
| `phase_3/` | the reward, the action mapping and one environment step | `docs/learn/phase-3.md` |
| `phase_4/` | Wilson interval, exact McNemar test, paired bootstrap, Holm correction, breaking point | `docs/learn/phase-4.md` |
| `phase_5/` | the C control loop: gyro integration, Kalman prediction, one attitude axis with anti-windup, supervisor mode changes | `docs/learn/phase-5.md` |

```bash
uv run pytest exercises/phase_1      # fails until you fill in exercises/phase_1/physics.py
```
