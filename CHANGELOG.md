# Changelog

## 0.13.0 - Revision B
- RK-1 redesigned around one contra-rotating motor; two builds with ordinary motors (side rod, top lever), all three under the same design checks.
- Removed V1 to V7, the bare gimbals and the revision A RK-1, with their pages, files and firmware.
- Push study: moving the battery to the top would survive 2 N pushes; more thrust would not. Vehicle not changed.
- Stress analysis of the gimbal parts; the pushrod arms were too weak for a jammed servo and now have a web.
- Estimator applies a position fix at the time it was measured, gains swept again; 20 Hz receiver on the parts list.
- Benchmark rerun on revision B: PID 88.9 %, LQR 83.4 %, PPO 58.5 % of 1400 held-out flights
  (a first run, before the estimator fix, gave 76.5, 70.6 and 46.4 %).

## 0.12.1
- V3 to V7: 6 × 4 inch props, wider motor cage and 40 A ESCs so the thrust matches the weight; thrust figures added to each build guide.

## 0.12.0 - Site rebuild

- V3 to V7 are complete vehicles in the RK-1 layout; their bare mechanisms are in the gimbal lab.
- New home, version history, gimbal lab and theory pages; line drawings for every model; dark theme by default.
- Removed CR-1, the parts page and the separate gimbal, PID and sizing pages.

## 0.11.0 - Five gimbal mechanisms, new numbering

- Removed the two early studies and the monocopter. The geared gimbal is now V1, the braced frame V2, and the main model is RK-1.
- New V3 to V7: curved-gear, direct-drive, two pushrod and flexing-neck mechanisms, with print files, drawings, wiring, controller code and a 3D page.

## 0.10.0 - CR-1 motor unit

- Contra-rotating unit from two ordinary motors (6 and 10 inch versions) and a lever thrust stand.

## 0.9.0 - V5, V4 and circuits

- RK-1 is the main model, now called V5. Earlier studies renumbered V1 to V3.
- New V4: V5 look on the geared gimbal, braced frame, cascaded 500 Hz controller with phone tuning.
- Circuit diagrams and connection tables for V3 and V4.

## 0.8.0 - V2 with a geared gimbal

- New V2: coarse-gear two-axis gimbal on four bearings, four one-piece laser-cut legs with slot-in deck and plates.
- The pushrod model is now V1, the finned model V0; the single-motor study is removed.

## 0.7.0 - V2

- New current design: the original look on forgiving mechanics (ball-joint pushrods, fixed servos, bearing pivots, rods in deep printed sockets), colour-coded parts, dashboard with exploded view and assembly steps, line drawings.
- The earlier studies are renamed V0 and V1.
- Website returns to its original arrangement with new type and palette.

## 0.6.0 - Version 3 and a field-guide design

- Version 3: finned rocket with two back-to-back counter-rotating motors, direct-drive gimbal, egg-crate laser-cut frame, firmware with yaw damping.
- Site restored to its fuller navigation with all three versions, restyled: serif and mono, one blue, figures on graph paper, contents list.

## 0.5.0 - TVC-1 single-motor rocket

- New primary design: one A2212 1000KV motor on a direct-drive two-servo gimbal, laser-cut acrylic legs and decks, printed joints, ESP32 + MPU firmware with bench and flight modes.
- Site focuses on TVC-1; the monocopter has its own single window; the coaxial design is kept as a shelved concept.

## 0.4.0 - phone control, stronger frame, themes

- **Phone control for MC-1.** The ESP32-S3 makes its own Wi-Fi network (`MC1-FLY`) and serves a web page: throttle that always ramps (0.30 per second up, 0.60 per second down), climb and descend buttons with three rates, Hover and Land, a direction wheel that maps to the right vane servos, yaw, hold-to-arm, kill, throttle limit, trims. Flight logic in `firmware/lib/tvc_core/phone_mode.h` with host tests; the page is checked against the C++ mapping; `scripts/gen-webui.mjs` embeds it in the firmware. A demo of the same page is on the site (`web/control.html`). No radio receiver on MC-1 any more.
- **Stronger MC-1 structure.** Posts 12 x 24 mm (twice the bending strength), T-section arms with an 11 mm rib and a 12 x 24 pad with two screws, three screws per arm at the hub plate, 3.0 mm stators, wider foot caps. Interference check still clean. Mass about 892 g.
- **Two separate STL sets** (monocopter first, rocket second) with one zip each, per-vehicle printable-parts docs, and a vehicle switch on the parts page and the build wizard.
- **Dark mode** (black and orange) with a switch in the header; every page, canvas and 3D view follows it.
- Viewers frame the whole model for any window shape; the part-info box no longer covers the controls heading.
- The bill of materials page and prices are gone; the parts list (what to get, with masses) stays in the docs.

## 0.3.0 - MC-1 redesigned for a 10 inch prop

- New MC-1 design: 10 inch pusher prop, 28xx motor on 4S, four posts that are also the legs, prop guard ring, four direct-drive vane servos in cradles, four stator fins, hub plate with the battery, electronics deck. 12 part types (45 printable pieces) with STL files, interference-checked with the vanes at full deflection and in the installation pose.
- ESP32-S3 controller, no IMU: `firmware/monocopter` is now pilot-in-the-loop (`manual_mode.h`, host-tested). Phase 1 docs, parts list, wiring, wizard steps, requirements and the 3D model rewritten.
- Rocket cage arms now have a flat underside (half lap fixed).

## 0.2.0 - printable parts

- 18 printable STL files for the RK-1 rocket (`hardware/cad/stl/rocket`), generated from `scripts/cad/` with the same `src/data/spec.js` as the models.
- `npm run cad` regenerates the STL files, `parts.json` and `docs/cad-parts.md`; `npm run cad:assembly` checks interference at nine gimbal poses; CI checks that the STL files match the source.
- Rods are 400 mm. Pivot hardware is M3 bolts with 683ZZ bearings. Build guide, wizard steps and gimbal design updated to the printed parts.
- Parts page `web/parts.html` with 3D preview and downloads.

## 0.1.0 - baseline

- Repository structure, docs for Phase 1 (monocopter) and Phase 2 (TVC rocket).
- three.js models of both vehicles, interactive viewers, build wizards, PID / gimbal / sizing labs, wiring diagrams.
- BOM as JSON with generated CSV and Markdown.
- Portable firmware core (PID, Mahony AHRS, vane mixer, gimbal map, CRSF parser, flight-state machine) with host tests.
- Teensy 4.1 firmware projects for both vehicles.
