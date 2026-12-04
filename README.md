# TVC Rocket: open build guide

## The rocket, and the experiments

The main model is RK-1: [3D model](web/rocket.html) · [build wizard](web/assembly.html?model=rocket) · [design](docs/phase2-rocket/01-design.md) · [printable parts](docs/phase2-rocket/printable-parts.md).

| Build | What it tries | Notes | Files |
|---|---|---|---|
| CR-1 | Contra-rotating unit from two ordinary motors, with a thrust stand | [docs/cr1](docs/cr1/README.md) | [zip](hardware/cr1/cr1-files.zip) |
| V1 | Geared gimbal, one-piece legs | [docs/v1](docs/v1/README.md) | [zip](hardware/v1/v1-files.zip) |
| V2 | RK-1 look, braced frame, better controller | [docs/v2](docs/v2/README.md) | [zip](hardware/v2/v2-files.zip) |
| V3 | Curved-gear gimbal: two curved gear racks and small pinions, 3 : 1 | [docs/v3](docs/v3/README.md) · [3D](web/mech.html?m=v3) | [zip](hardware/v3/v3-files.zip) |
| V4 | Direct-drive yoke: a servo on each axis. No gears, no rods | [docs/v4](docs/v4/README.md) · [3D](web/mech.html?m=v4) | [zip](hardware/v4/v4-files.zip) |
| V5 | Side-servo pushrods: low servos beside the motor pull short rods | [docs/v5](docs/v5/README.md) · [3D](web/mech.html?m=v5) | [zip](hardware/v5/v5-files.zip) |
| V6 | Top-lever pushrods: two long levers on the motor carrier, flat rods | [docs/v6](docs/v6/README.md) · [3D](web/mech.html?m=v6) | [zip](hardware/v6/v6-files.zip) |
| V7 | Flexing-neck thruster: the motor hangs on a bending neck, pulled by two rods | [docs/v7](docs/v7/README.md) · [3D](web/mech.html?m=v7) | [zip](hardware/v7/v7-files.zip) |

An open guide to build an electric thrust-vector-controlled (TVC) rocket (**RK-1**): models, procedures, components, firmware and interactive tutorials.

RK-1 carries coaxial brushless motors in a 2-axis gear-driven gimbal steered by servos, a three-plate stack on four carbon rods, four splayed legs, an IMU and an attitude control loop.

![RK-1 TVC rocket, three.js model](assets/screenshots/rocket-hero.png)

![RK-1 exploded view](assets/screenshots/rocket-exploded.png)

> The 3D models are procedural three.js code (`src/models/`), driven by one parameter file (`src/data/spec.js`). They mirror the CAD browser tree of the Fusion project (`tvc`, `gear36t1`, `gear36t2`, `rods`, `landing-frame`, `battery-frame`, `pcb-frame`, `telemetry-frame`, `landing-gear`, `test-stand`). They are visualisation and teaching models. The printable parts are separate, generated files: [18 STL files for the rocket](hardware/cad/stl/rocket/), listed in [docs/cad-parts.md](docs/cad-parts.md) and downloadable from [web/parts.html](web/parts.html). See also [docs/cad-mapping.md](docs/cad-mapping.md).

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
| [`parts.html`](web/parts.html) | Printable STL parts for the rocket: 3D preview, single files and zip download |
| [`assembly.html?model=rocket`](web/assembly.html?model=rocket) | Step-by-step build wizard with the current step highlighted on the model |
| [`pid.html`](web/pid.html) | Single-axis attitude PID lab: gains, latency, actuator lag, noise |
| [`gimbal.html`](web/gimbal.html) | Thrust, lever arm, gear ratio, servo torque and resolution |
| [`sizing.html`](web/sizing.html) | Live mass budget from the parts list, thrust-to-weight, hover power and endurance |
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
