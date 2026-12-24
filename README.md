# TVC Rocket: open build guide

An open guide to build a small electric thrust-vector-controlled rocket (RK-1), and a simulation study of how to
control it. The hardware content (models, build guides, firmware) starts at [The rocket](#the-rocket-and-the-experiments).

## Result

In a MuJoCo simulation of RK-1 (hover at 1 m, then descend and land on a pad), **a PPO policy trained for this
task did not beat a tuned PID or LQR controller.** On 1400 held-out cases (seven scenarios × 200):

- **PID 88.6 %** landed (95 % interval 86.9 to 90.2), **LQR 82.8 %** (80.7 to 84.7), **PPO 67.7 %** (65.2 to 70.1).
- All three land every nominal case. PPO is worse than PID in every disturbed scenario except a slow servo, where
  the two are not distinguishable. It is closest on pushes, where it matches LQR.
- Its weakness is precision. Its median hold error is 0.37 m (PID 0.03 m), so disturbances push it past
  the 0.5 m landing limit. In wind it often stops descending and hovers.
- All three run a control step in 29 to 44 µs in Python, against a 10 ms control period. PPO stores 5571 numbers,
  LQR 48 and PID 14.

These numbers come from simulation only. Nothing here has flown. The full results, with charts, are on the
**[results page](web/results.html)**.

## Video

![Same held-out start, pushed at 1.5 s. Top row 1 N, bottom row 2 N. Left to right: PID, LQR, PPO.](media/push_side_by_side.gif)

The same held-out start for each controller, pushed sideways for 0.1 s at 1.5 s ([MP4](media/push_side_by_side.mp4)).
Top row, 1 N: PID and LQR land and PPO touches down sideways. Bottom row, 2 N: all three lose the vehicle. The
2 N push (the middle of the benchmark range) was picked before rendering. The 1 N row was added afterwards
because nobody survived 2 N. This is one case, not evidence: the table is.

## The table

Success rate on the held-out seeds (100000 to 100199), 200 cases per cell, 95 % Wilson interval:

| Scenario | PID | LQR | PPO |
|---|---|---|---|
| nominal | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] |
| initial tilt 10 to 30° | 99.5 % [97.2, 99.9] | 87.5 % [82.2, 91.4] | 79.0 % [72.8, 84.1] |
| push 0.5 to 3 N | 48.5 % [41.7, 55.4] | 26.5 % [20.9, 33.0] | 24.5 % [19.1, 30.9] |
| wind 1 to 6 m/s + gusts | 83.5 % [77.7, 88.0] | 79.0 % [72.8, 84.1] | 23.0 % [17.7, 29.3] |
| sensor noise ×2 to ×10 | 97.5 % [94.3, 98.9] | 86.5 % [81.1, 90.6] | 75.0 % [68.6, 80.5] |
| slow servo ×2 to ×5 | 91.5 % [86.8, 94.6] | 100.0 % [98.1, 100] | 93.5 % [89.2, 96.2] |
| mass, CoM, inertia error | 100.0 % [98.1, 100] | 100.0 % [98.1, 100] | 79.0 % [72.8, 84.1] |
| **all 1400** | **88.6 % [86.9, 90.2]** | **82.8 % [80.7, 84.7]** | **67.7 % [65.2, 70.1]** |

Success means no tilt over 30° in flight, then a touchdown at ≤ 0.6 m/s down, ≤ 0.4 m/s sideways, ≤ 10° tilt and
≤ 0.5 m from the pad. Paired tests on the same cases (exact McNemar, Holm-corrected):
[results/test/paired.md](results/test/paired.md). Analysis of every failure mode:
[results/test/README.md](results/test/README.md). Protocol, frozen before PPO existed:
[docs/evaluation.md](docs/evaluation.md).

Past the benchmark ranges, one disturbance at a time, 50 held-out seeds per point
([results/stress](results/stress/stress.png)), each controller first drops below 50 % at:

| Disturbance | PID | LQR | PPO |
|---|---|---|---|
| initial tilt | 30° | 30° | 30° |
| steady wind (+ 1 m/s gusts) | 6 m/s | 6 m/s | 2 m/s |
| servo slowdown | ×5 | ×7 | ×5 |
| push (0.1 s) | 2 N | 1.5 N | 1.5 N |
| mass error | −30 % and +40 % | none in −40 to +60 % | −20 % and +60 % |

![Success against disturbance size](results/stress/stress.png)

## Reproduce

Needs Python 3.12 and [uv](https://docs.astral.sh/uv/). CPU only.

```bash
uv sync
uv run pytest                                                   # under 10 s
uv run python -m tvcsim.evaluate --split test --controllers PID LQR PPO   # the table, about 9 min on 10 cores
uv run python -m tvcsim.stats                                   # paired tests and totals
uv run python -m tvcsim.stress                                  # breaking points, about 13 min
uv run python -m tvcsim.inference                               # time and memory per control step
MUJOCO_GL=egl uv run python -m tvcsim.video                     # the video (needs ffmpeg)
uv run python -m tvcsim.sil                                     # C port against Python, about 5 min on 10 cores
uv run python -m tvcsim.site_data                               # data for web/results.html
```

The evaluation uses the committed policy (`results/ppo/dr/seed1/policy.npz`). To train it again
(51 min for the nominal stage and 34 min for the randomised stage on 10 cores; on the same machine the same seed
gives the same policy):

```bash
uv run python -m tvcsim.rl.train --condition nominal --seed 1
uv run python -m tvcsim.rl.train --condition dr --seed 1
```

Every number above is written by one of these commands into `results/`. Seeds and configs are saved next to
them.

## How it works

- **Simulator** (`tvcsim/sim.py`, `tvcsim/config/rk1.toml`). MuJoCo at 1 kHz: thrust at the gimbal pivot, a servo
  lag with a rate limit, motor lag, drag and wind. Each vehicle number is labelled as from CAD, datasheet or assumed.
  Tests check it against hand-derived answers ([validation plot](results/validation.png)).
- **Sensing** (`tvcsim/sensors.py`, `tvcsim/estimator.py`). A noisy, biased IMU at 500 Hz and a position fix at
  50 Hz go into one estimator. Every controller sees only the estimate, at 100 Hz, with the same gimbal and thrust
  limits.
- **PID** (`tvcsim/control/pid.py`). A cascade: position to tilt set-point (capped at 15°), tilt to rate, rate to
  gimbal angle.
- **LQR** (`tvcsim/control/lqr.py`). A discrete LQR on a linear hover model, with servo lag and integral states.
  Both classical controllers were tuned by the same search on tuning seeds 0 to 39.
- **PPO** (`tvcsim/rl/`). A 64-64 tanh network with 18 inputs (errors, tilt, rates, a position integral and the
  last action) and 3 outputs (two gimbal angles and thrust). It was trained with stable-baselines3 for 6 M steps
  on nominal cases, then 4 M more steps with all disturbances randomised. Six runs were made (three seeds × two
  conditions). The one with the most successes on tuning seeds was picked; it was never tuned on held-out seeds.
- **Benchmark** (`tvcsim/evaluate.py`, `tvcsim/stats.py`). Seven scenarios, 200 held-out seeds each, identical
  cases for every controller, Wilson intervals and paired tests.

Background, written for a CS student, with derivations: [docs/learn/](docs/learn/).

## Towards the flight computer

The PID is the controller chosen for RK-1's Teensy 4.1 ([why](docs/controller-choice.md)).
It is ported to plain C in [`firmware/lib/tvc_c`](firmware/lib/tvc_c): the estimator, the cascaded PID, the roll damper, a safety supervisor and the board glue.
There is no dynamic memory, and the state is 336 bytes for the controller plus 104 for the supervisor.
`uv run python -m tvcsim.sil` checks it against the Python version ([results](results/sil/README.md)):

- **Recorded inputs, 70 held-out episodes, every control step.**
  - The worst gimbal difference was 9.7e-5 rad. The tolerance is 1e-4 rad, about a ninth of one servo microsecond.
  - The worst thrust difference was 8.1e-5 N. The tolerance is 1e-3 N.
- **In the loop with the simulator, 1400 held-out episodes.** All 1400 had the same outcome as the Python PID.
- **With the safety supervisor in the loop.**
  - It cut the motors in 96 episodes, all for tilt.
  - None of those 96 would have landed without it.

The bench program ([`firmware/rk1-c`](firmware/rk1-c)) builds for the Teensy 4.1 and has **never been flashed or run on it**.
The tests run the same program on a simulated board: radio, IMU, switches, servos and ESCs (`firmware/test/bench_sim.cpp`).
The first powered tests follow [docs/bench-test.md](docs/bench-test.md): electronics only, then servos only, then restrained with thrust capped below the vehicle's weight.


- **The first three reward functions.** Each pilot run found a loophole: drifting metres away where the reward was
  flat, and hovering until the time limit because that scored better than a bad landing. The final reward
  (`tvcsim/rl/reward.py`) closes those, with tests. The hovering habit still shows up in wind.
- **Domain randomisation from scratch.** After 6 M steps, 0.55 % of training episodes ended in a landing. The
  randomised policies now start from the nominal ones.
- **Randomisation helped less than hoped.** On tuning seeds it added 3.6 points on average over the nominal-only
  policies (59.4 % to 63.0 %). The randomised runs also trained 4 M steps longer, and seed-to-seed spread was as
  large as the effect ([results/ppo/summary.md](results/ppo/summary.md)).
- **Only three seeds per condition, not five.** The six runs took 4.6 hours of training. Two more seeds per
  condition would have added about 3 hours, so they were not run. One run (nominal seed 2) hit its 60-minute limit
  at 5.6 M of 6 M steps.

## Limits

- Simulation only. The vehicle model has assumed values (labelled in `rk1.toml`), no ground effect, no prop wash
  and no flexible structure. None of this has been checked on hardware.
- PPO got a training budget that fits a laptop (10 M steps). A larger budget, another algorithm or a different
  reward might change the ranking. That was not tested.
- The benchmark ranges were chosen before any controller was tested. Different ranges would give different
  numbers. The stress sweeps show how each controller degrades past them.
- Timings are Python on one laptop core. They rank the controllers but are not flight-computer numbers.
- The C flight code has only run on a PC. It builds for the Teensy with PlatformIO, but has not run there, so neither has its hardware watchdog.
  Its thrust curve and servo directions are placeholders until the bench tests measure them.

## The rocket, and the experiments

The main model is RK-1: [3D model](web/rocket.html) · [build wizard](web/assembly.html?model=rocket) · [design](docs/phase2-rocket/01-design.md) · [printable parts](docs/phase2-rocket/printable-parts.md).

| Build | What it is | Notes | Files |
|---|---|---|---|
| V1 | Geared gimbal, one-piece legs | [docs/v1](docs/v1/README.md) | [zip](hardware/v1/v1-files.zip) |
| V2 | RK-1 look, braced frame, better controller | [docs/v2](docs/v2/README.md) | [zip](hardware/v2/v2-files.zip) |
| V3 | Curved-gear build: Two curved racks and small pinions steer the motor unit, 3 : 1. | [docs/v3](docs/v3/README.md) | [zip](hardware/v3/v3-files.zip) |
| V4 | Direct-drive build: Each servo sits on its own axis of a hanging yoke. | [docs/v4](docs/v4/README.md) | [zip](hardware/v4/v4-files.zip) |
| V5 | Side-servo build: Servos low beside the gimbal pulling short upright rods. | [docs/v5](docs/v5/README.md) | [zip](hardware/v5/v5-files.zip) |
| V6 | Top-lever build: Long levers on the motor carrier and flat pushrods from high servo seats. | [docs/v6](docs/v6/README.md) | [zip](hardware/v6/v6-files.zip) |
| V7 | Flexing-neck build: No bearings: the motor unit hangs on a bending neck and two long rods pull it. | [docs/v7](docs/v7/README.md) | [zip](hardware/v7/v7-files.zip) |

The five gimbal mechanisms inside V3 to V7 can be built on their own: [curved-gear gimbal](docs/gimbals/g1/README.md), [direct-drive yoke](docs/gimbals/g2/README.md), [side-servo pushrods](docs/gimbals/g3/README.md), [top-lever pushrods](docs/gimbals/g4/README.md), [flexing neck](docs/gimbals/g5/README.md).

An open guide to build an electric thrust-vector-controlled (TVC) rocket (**RK-1**): models, procedures, components, firmware and interactive tutorials.

RK-1 carries coaxial brushless motors in a 2-axis gear-driven gimbal steered by servos, a three-plate stack on four carbon rods, four splayed legs, an IMU and an attitude control loop.

![RK-1 TVC rocket, three.js model](assets/screenshots/rocket-hero.png)

![RK-1 exploded view](assets/screenshots/rocket-exploded.png)

> The 3D models are procedural three.js code (`src/models/`), driven by one parameter file (`src/data/spec.js`). They mirror the CAD browser tree of the Fusion project (`tvc`, `gear36t1`, `gear36t2`, `rods`, `landing-frame`, `battery-frame`, `pcb-frame`, `telemetry-frame`, `landing-gear`, `test-stand`). They are visualisation and teaching models. The printable parts are separate, generated files: [18 STL files for the rocket](hardware/cad/stl/rocket/), listed in [docs/cad-parts.md](docs/cad-parts.md) and downloadable from [web/rocket.html](web/rocket.html). See also [docs/cad-mapping.md](docs/cad-mapping.md).

## Simulation (Python)

`tvcsim/` is a MuJoCo model of RK-1 for testing controllers: thrust at the gimbal pivot, servo and motor lag, gimbal
limits, drag and wind. Every vehicle number is in [`tvcsim/config/rk1.toml`](tvcsim/config/rk1.toml) with a label
(`from CAD`, `datasheet`, `assumed`) and its source; frames and signs are in [docs/conventions.md](docs/conventions.md).

```bash
uv sync                                  # Python 3.12, MuJoCo, NumPy, SciPy
uv run pytest                            # physics checks against hand-derived answers
uv run python -m tvcsim.feasibility      # thrust-to-weight and the task it allows
MUJOCO_GL=egl uv run python -m tvcsim.demo   # renders media/uncontrolled.gif
```

![Uncontrolled RK-1 with a 0.5 degree gimbal trim error lifting off and tipping over](media/uncontrolled.gif)

Without a controller the vehicle lifts off, the small torque from a 0.5° trim error turns into a growing tilt,
and it comes down on its side. Background: [docs/learn/phase-1.md](docs/learn/phase-1.md).

## Quick start

Requires Node 18+ (nothing else; three.js is vendored).

```bash
npm install          # only needed for screenshots (puppeteer-core)
npm start            # http://localhost:5173
npm test             # JS unit tests (sim + CAD)
npm run test:firmware   # C++ host tests (needs g++ or clang++)
npm run audit        # loads every page in headless Chrome: console errors, broken requests, text contrast
```

Open <http://localhost:5173> for the hub. Pages (all in `web/`):

| Page | What it teaches |
|---|---|
| [`rocket.html`](web/rocket.html) | Inspect every part, exploded view, live gimbal with the 2:1 gear stage, spinning contra-rotating props |
| [`assembly.html?model=rocket`](web/assembly.html?model=rocket) | Step-by-step build wizard with the current step highlighted on the model |
| [`theory.html#control`](web/theory.html#control) | Single-axis attitude PID lab: gains, latency, actuator lag, noise |
| [`theory.html#gimbal`](web/theory.html#gimbal) | Thrust, lever arm, gear ratio, servo torque and resolution |
| [`theory.html#sizing`](web/theory.html#sizing) | Live mass budget from the parts list, thrust-to-weight, hover power and endurance |
| [`wiring.html`](web/wiring.html) | Block diagram and pin map for RK-1 (Teensy 4.1) |
| [`results.html`](web/results.html) | Simulation results: PID, LQR and PPO on held-out cases, stress tests, learning curves, failure cases |
| [`doc.html`](web/doc.html) | Reads any document in `docs/` inside the site (links, images and diagrams resolved) |

The site has a light and a dark theme (the switch is in the header). It is static: GitHub Pages works out of the box (see `.github/workflows/pages.yml`).

## Repository map

```
README.md                 you are here
index.html                hub page (live 3D heroes + links)
web/                      interactive tutorials and viewers (HTML + ES modules)
src/
  data/spec.js            geometry and design parameters (single source of truth, mm)
  data/steps.js           build-wizard step data
  models/rocket.js        RK-1 three.js model
  sim/attitude.js         single-axis control simulation (PID lab + tests)
  common/                 stage, geometry kit, viewer app
docs/                     all documentation (start at docs/README.md)
hardware/
  bom/*.json              parts list with masses (source of truth)
  cad/                    print-ready STL files (rocket) + parts.json manifest
firmware/
  lib/tvc_core/           portable C++17 core: PID, AHRS, mixers, CRSF, flight state machine, phone flight mode
  lib/tvc_hal/            Teensy hardware drivers (ICM-42688-P)
  rocket/                 PlatformIO project, RK-1 (Teensy 4.1)
  test/                   host-side unit tests (g++)
test/                     JS tests
scripts/                  serve, screenshot, parts-list generator, firmware test runner
assets/screenshots/       generated by `npm run screenshots`
vendor/three/             three.js r170 (MIT), vendored so the repo works offline
```

## Documentation

Start at **[docs/README.md](docs/README.md)**. Highlights:

- [Project overview and gates](docs/00-project-overview.md): goals, vehicle summary, go / no-go gates
- [Requirements](docs/01-requirements.md) · [Architecture](docs/02-architecture.md) · [Design choices](docs/design-choices.md)
- **RK-1 rocket:** [design](docs/phase2-rocket/01-design.md) · [parts list](docs/phase2-rocket/02-parts-list.md) · [build guide](docs/phase2-rocket/03-build-guide.md) · [wiring](docs/phase2-rocket/04-wiring.md) · [gimbal design](docs/phase2-rocket/05-gimbal-design.md) · [firmware & GNC](docs/phase2-rocket/06-firmware-and-gnc.md) · [test stand procedure](docs/phase2-rocket/07-test-stand-procedure.md) · [flight test plan](docs/phase2-rocket/08-flight-test-plan.md)
- [Safety](docs/safety.md) (read first) · [3D printing](docs/printing.md) · [Theory](docs/theory/) · [Glossary](docs/glossary.md)

## License

MIT for the code and documents in this repository (see [LICENSE](LICENSE)). three.js is MIT, vendored under `vendor/three/`.
