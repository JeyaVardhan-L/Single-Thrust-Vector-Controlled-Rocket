# TVC Rocket: open build guide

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
