# Documentation index

**Now testing:** [CR-1](cr1/README.md), a contra-rotating motor unit. **The rocket** is RK-1, described in the documents below. Other builds: [V1](v1/README.md) geared gimbal, [V2](v2/README.md) braced frame, and five gimbal mechanisms: [V3](v3/README.md) curved-gear gimbal, [V4](v4/README.md) direct-drive yoke, [V5](v5/README.md) side-servo pushrods, [V6](v6/README.md) top-lever pushrods, [V7](v7/README.md) flexing-neck thruster.

Read in this order the first time. Afterwards use it as a lookup.

## 0. Before anything else

1. **[Safety](safety.md)**: rules for propellers, LiPo batteries, motors, test stands, range. Non-negotiable.
2. **[Project overview](00-project-overview.md)**: goals, vehicle summary, the go / no-go gates.
3. **[Design choices](design-choices.md)**: the baseline values (motor, gears, stack, recovery) and the alternatives.

## 1. System level

| Document | Content |
|---|---|
| [01-requirements.md](01-requirements.md) | Numbered requirements for the rocket, traceable to tests |
| [02-architecture.md](02-architecture.md) | Mechanical, electrical, software and data-flow architecture with diagrams |
| [cad-mapping.md](cad-mapping.md) | CAD browser tree ↔ three.js part ids ↔ parts-list lines ↔ STL files |
| [cad-parts.md](cad-parts.md) | Printable STL files and zip archive for RK-1 |
| [printing.md](printing.md) | Materials, print settings, per-part print list and orientation |
| [glossary.md](glossary.md) | Terms and abbreviations |

## 2. RK-1 TVC rocket

| # | Document |
|---|---|
| 1 | [Design](phase2-rocket/01-design.md): concept, mass / CG / inertia, stability, sizing |
| 2 | [Parts list](phase2-rocket/02-parts-list.md) (generated) |
| 3 | [Build guide](phase2-rocket/03-build-guide.md) |
| 4 | [Wiring](phase2-rocket/04-wiring.md) |
| 5 | [Gimbal design](phase2-rocket/05-gimbal-design.md): kinematics, gears, torque, backlash, calibration |
| 6 | [Firmware and GNC](phase2-rocket/06-firmware-and-gnc.md): states, attitude error, control, sign convention |
| 7 | [Test stand procedure](phase2-rocket/07-test-stand-procedure.md): static thrust, gimbal sweeps, closed loop on a rig, abort criteria |
| 8 | [Flight test plan](phase2-rocket/08-flight-test-plan.md): from tethered hop to free flight |
| + | [Printable parts](phase2-rocket/printable-parts.md): the rocket STL set and hardware counts |

## 3. Theory (short, practical)

- [TVC basics](theory/tvc-basics.md)
- [Control: PID for attitude](theory/control-pid.md)
- [Sizing equations](theory/sizing-equations.md)

## Interactive companions

Everything above has an interactive counterpart in the web viewer (`npm start`): 3D model, build wizard, PID lab, gimbal lab, sizing calculator, wiring diagram. Links are in the [root README](../README.md).

## Conventions used in the docs

- **Axes (vehicle):** aerospace FRD. X forward (rocket: nose, up in flight), Y right, Z down. Positive roll = right wing down, positive pitch = nose up, positive yaw = clockwise seen from above.
- **Axes (3D model):** three.js Y-up. Rocket nose is +Y in the model; the gimbal axes are X and Z.
- **Units:** millimetres for geometry, SI elsewhere unless stated.
- **"Gate":** a documented go / no-go checkpoint with pass criteria. Do not skip gates.
