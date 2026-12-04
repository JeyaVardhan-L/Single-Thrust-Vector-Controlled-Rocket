# TVC Rocket: open build guide

## The rocket, and the experiments

The main model is V5 (RK-1): [3D model](web/rocket.html) · [build wizard](web/assembly.html?model=rocket) · [design](docs/phase2-rocket/01-design.md) · [printable parts](docs/phase2-rocket/printable-parts.md).

| Experiment | What it tried | Notes | Files |
|---|---|---|---|
| CR-1 | Contra-rotating unit from two ordinary motors, with a thrust stand | [docs/cr1](docs/cr1/README.md) | [zip](hardware/cr1/cr1-files.zip) |
| V4 | V5 look, braced frame, better controller | [docs/v4](docs/v4/README.md) | [zip](hardware/v4/v4-files.zip) |
| V3 | Geared gimbal, one-piece legs | [docs/v3](docs/v3/README.md) | [zip](hardware/v3/v3-files.zip) |
| V2 | Pushrod gimbal, rods and printed joints | [docs/v2](docs/v2/README.md) | [zip](hardware/v2/v2-files.zip) |
| V1 | Finned body, direct-drive gimbal | [docs/v1](docs/v1/README.md) | [zip](hardware/v1/v1-files.zip) |

An open guide to build an electric thrust-vector-controlled (TVC) rocket in two phases: models, procedures, components, firmware and interactive tutorials.

| Phase | Vehicle | Purpose |
|---|---|---|
| **1** | **MC-1 vane-control monocopter**: one motor with a 10 inch prop, four servo-driven vanes in the prop wash, ESP32-S3, no IMU, print-and-fly | Experiment: prove the propulsion stack, servos and their power, the radio link, failsafes and operating procedures on a vehicle you can crash cheaply (pilot-flown, tethered) |
| **2** | **RK-1 TVC rocket**: coaxial brushless motors in a 2-axis gear-driven gimbal steered by servos, three-plate stack, four splayed legs | The main goal. Reuses the Phase 1 propulsion practice, servo power, link and procedures; adds the IMU and the control loop |

![RK-1 TVC rocket, three.js model](assets/screenshots/rocket-hero.png)

<table>
<tr>
<td width="50%"><img src="assets/screenshots/rocket-exploded.png" alt="Rocket exploded view"><br><sub>RK-1 exploded view (generated from the same model)</sub></td>
<td width="50%"><img src="assets/screenshots/monocopter-hero.png" alt="Monocopter"><br><sub>MC-1 monocopter with vanes deflected (Phase 1)</sub></td>
</tr>
</table>

> The 3D models are procedural three.js code (`src/models/`), driven by one parameter file (`src/data/spec.js`). They mirror the CAD browser tree of the Fusion project (`tvc`, `gear36t1`, `gear36t2`, `rods`, `landing-frame`, `battery-frame`, `pcb-frame`, `telemetry-frame`, `landing-gear`, `test-stand`). They are visualisation and teaching models. The printable parts are separate, generated files: [18 STL files for the rocket](hardware/cad/stl/rocket/) and [12 part types (45 pieces) for the monocopter](hardware/cad/stl/monocopter/), listed in [docs/cad-parts.md](docs/cad-parts.md) and downloadable from [web/parts.html](web/parts.html). See also [docs/cad-mapping.md](docs/cad-mapping.md).

## Quick start

Requires Node 18+ (nothing else; three.js is vendored).

```bash
npm install          # only needed for screenshots (puppeteer-core)
npm start            # http://localhost:5173
npm test             # JS unit tests (sim + mixer)
npm run test:firmware   # C++ host tests (needs g++ or clang++)
npm run audit        # loads every page in headless Chrome: console errors, broken requests, text contrast
```

Open <http://localhost:5173> for the hub. Pages (all in `web/`):

| Page | What it teaches |
|---|---|
| [`rocket.html`](web/rocket.html) | Inspect every part, exploded view, live gimbal with the 2:1 gear stage, spinning contra-rotating props |
| [`monocopter.html`](web/monocopter.html) | Inspect parts, exploded view, drive the four vanes with roll / pitch / yaw |
| [`control.html`](web/control.html) | The phone flight deck for MC-1 (throttle ramps, direction wheel, arm, kill) running against a simulated vehicle |
| [`parts.html`](web/parts.html) | Printable STL parts in two sets (monocopter first, rocket second): 3D preview, single files and one zip each |
| [`assembly.html?model=rocket`](web/assembly.html?model=rocket) · [`?model=monocopter`](web/assembly.html?model=monocopter) | Step-by-step build wizard with the current step highlighted on the model |
| [`pid.html`](web/pid.html) | Single-axis attitude PID lab: gains, latency, actuator lag, noise |
| [`gimbal.html`](web/gimbal.html) | Thrust, lever arm, gear ratio, servo torque and resolution |
| [`sizing.html`](web/sizing.html) | Live mass budget from the parts list, thrust-to-weight, hover power and endurance |
| [`wiring.html`](web/wiring.html) | Block diagrams and pin maps (ESP32-S3 for the monocopter, Teensy 4.1 for the rocket) |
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
  models/rocket.js        Phase 2 three.js model
  models/monocopter.js    Phase 1 three.js model
  sim/attitude.js         single-axis control simulation (PID lab + tests)
  sim/mixer.js            monocopter vane mixer (mirrors the firmware)
  common/                 stage, geometry kit, viewer app
docs/                     all documentation (start at docs/README.md)
hardware/
  bom/*.json              parts list with masses (source of truth)
  cad/                    print-ready STL files (rocket, monocopter) + parts.json manifest
firmware/
  lib/tvc_core/           portable C++17 core: PID, AHRS, mixers, CRSF, flight state machine, phone flight mode
  lib/tvc_hal/            Teensy hardware drivers (ICM-42688-P)
  monocopter/             PlatformIO project, Phase 1 (ESP32-S3, no IMU)
  rocket/                 PlatformIO project, Phase 2 (Teensy 4.1)
  test/                   host-side unit tests (g++)
test/                     JS tests
scripts/                  serve, screenshot, parts-list generator, firmware test runner
assets/screenshots/       generated by `npm run screenshots`
vendor/three/             three.js r170 (MIT), vendored so the repo works offline
```

## Documentation

Start at **[docs/README.md](docs/README.md)**. Highlights:

- [Project overview and phase gates](docs/00-project-overview.md): goals, why a monocopter first, the go / no-go gates
- [Requirements](docs/01-requirements.md) · [Architecture](docs/02-architecture.md) · [Design choices](docs/design-choices.md)
- **Phase 1:** [design](docs/phase1-monocopter/01-design.md) · [parts list](docs/phase1-monocopter/02-parts-list.md) · [build guide](docs/phase1-monocopter/03-build-guide.md) · [phone control](docs/phase1-monocopter/09-phone-control.md) · [wiring](docs/phase1-monocopter/04-wiring.md) · [firmware & control](docs/phase1-monocopter/05-firmware-and-control.md) · [bench tests](docs/phase1-monocopter/06-bench-tests.md) · [tethered flight](docs/phase1-monocopter/07-tethered-flight-test.md) · [gate review](docs/phase1-monocopter/08-gate-review.md)
- **Phase 2:** [design](docs/phase2-rocket/01-design.md) · [parts list](docs/phase2-rocket/02-parts-list.md) · [build guide](docs/phase2-rocket/03-build-guide.md) · [wiring](docs/phase2-rocket/04-wiring.md) · [gimbal design](docs/phase2-rocket/05-gimbal-design.md) · [firmware & GNC](docs/phase2-rocket/06-firmware-and-gnc.md) · [test stand procedure](docs/phase2-rocket/07-test-stand-procedure.md) · [flight test plan](docs/phase2-rocket/08-flight-test-plan.md)
- [Safety](docs/safety.md) (read first) · [3D printing](docs/printing.md) · [Theory](docs/theory/) · [Glossary](docs/glossary.md)

## License

MIT for the code and documents in this repository (see [LICENSE](LICENSE)). three.js is MIT, vendored under `vendor/three/`.
