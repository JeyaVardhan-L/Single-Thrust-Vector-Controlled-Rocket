# Thrust-vector-controlled rocket: simulation, control and flight code

[![CI](https://github.com/JeyaVardhan-L/Single-Thrust-Vector-Controlled-Rocket/actions/workflows/ci.yml/badge.svg)](https://github.com/JeyaVardhan-L/Single-Thrust-Vector-Controlled-Rocket/actions/workflows/ci.yml)

A small electric rocket that steers by tilting its motors. This repository takes it from parametric CAD to a physics
simulator, three controllers compared on a frozen benchmark, and a C flight program tested against that simulator.

**[Website](https://jeyavardhan-l.github.io/Single-Thrust-Vector-Controlled-Rocket/)** ·
**[Results with charts](https://jeyavardhan-l.github.io/Single-Thrust-Vector-Controlled-Rocket/web/results.html)** ·
**[Design review](docs/design-review.md)**

> **Status:** everything here is simulation and software. No vehicle has been built or flown, and the
> [design review](docs/design-review.md) finds that the main CAD model needs changes before it can be.

![The same start, pushed at 1.5 s. Top row 1 N, bottom row 2 N. Left to right: PID, LQR, PPO.](media/push_side_by_side.gif)

*The same held-out start for each controller, pushed sideways for 0.1 s. Left to right: PID, LQR, PPO. Top row 1 N,
bottom row 2 N ([MP4](media/push_side_by_side.mp4)). One case, chosen to illustrate: the table is the evidence.*

## Result: the learned policy did not beat classical control

Hover at 1 m, then descend and land on a pad. 200 held-out cases per scenario, identical for every controller.

| Scenario | PID | LQR | PPO |
|---|---|---|---|
| nominal | **100.0 %** | **100.0 %** | **100.0 %** |
| initial tilt 10 to 30° | **99.5 %** | 87.5 % | 79.0 % |
| push 0.5 to 3 N | **48.5 %** | 26.5 % | 24.5 % |
| wind 1 to 6 m/s with gusts | **83.5 %** | 79.0 % | 23.0 % |
| sensor noise ×2 to ×10 | **97.5 %** | 86.5 % | 75.0 % |
| slow servo ×2 to ×5 | 91.5 % | **100.0 %** | 93.5 % |
| mass, centre-of-mass and inertia error | **100.0 %** | **100.0 %** | 79.0 % |
| **all 1400** | **88.6 %** | **82.8 %** | **67.7 %** |

PPO's median hold error is 0.37 m against 0.03 m for PID, so disturbances push it past the 0.5 m landing limit. It got
a laptop-sized training budget (10 M steps); a larger one might change the ranking, and that was not tested.
[Intervals, paired tests and every failure mode](results/test/README.md) ·
[protocol, frozen before PPO existed](docs/evaluation.md).

## What is in here

| Area | Work | Where |
|---|---|---|
| Simulation | MuJoCo rigid body at 1 kHz with servo and motor lag, drag and wind, checked against hand-derived answers | [`tvcsim/`](tvcsim/) |
| Estimation | Attitude and position estimate from a noisy, biased IMU and a position fix | [`tvcsim/estimator.py`](tvcsim/estimator.py) |
| Control | Cascaded PID and discrete LQR, tuned by the same search | [`tvcsim/control/`](tvcsim/control/) |
| Reinforcement learning | PPO with domain randomisation, three seeds per condition; reward loopholes found and tested | [`tvcsim/rl/`](tvcsim/rl/) |
| Statistics | Held-out seeds, Wilson intervals, exact McNemar tests with Holm correction, stress sweeps | [`results/`](results/) |
| Embedded C | PID port with no dynamic memory, safety supervisor and hardware watchdog for a Teensy 4.1 | [`firmware/`](firmware/) |
| Verification | The C code gives the same outcome as the Python PID in all 1400 held-out episodes | [`results/sil/`](results/sil/README.md) |
| CAD | Parametric parts in code, with interference checks over the gimbal range | [`scripts/cad/`](scripts/cad/) |
| Web | Interactive 3D models, control labs and results pages in three.js and Svelte | [`web/`](web/) |

## Run it

Python 3.12 with [uv](https://docs.astral.sh/uv/), CPU only:

```bash
uv sync
uv run pytest
uv run python -m tvcsim.evaluate --split test --controllers PID LQR PPO   # the table, about 9 min on 10 cores
uv run python -m tvcsim.stats                                             # paired tests and totals
```

Node 18 or newer for the website and CAD:

```bash
npm install
npm start            # http://localhost:5173
npm test             # simulator and CAD tests
npm run test:firmware
```

The commands for training, stress tests, timing and video are in the [learning notes](docs/learn/); all other
documents, including the earlier designs V1 to V7, are in [docs/](docs/README.md).

## Limits

* The vehicle model uses assumed values for thrust, lags and drag. No ground effect or prop wash. Nothing is checked on
  hardware.
* The simulated controllers get a 2 cm position fix. The current parts list has no sensor that provides one.
* The Teensy program builds but has never run on a board. Its thrust curve and servo directions are placeholders until
  bench tests measure them ([bench plan](docs/bench-test.md)).

## License

[MIT](LICENSE). three.js is included under its own MIT licence in `vendor/three/`.
