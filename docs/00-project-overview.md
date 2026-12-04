# Project overview

## Goal

Build and fly an **electric thrust-vector rocket (RK-1)**: a pair of brushless motors with propellers hangs in a two-axis gimbal, two servos steer it, and a flight computer holds the vehicle upright while the pilot flies the throttle. This repository is the baseline for it: models, procedures, components, firmware and tutorials.

## Vehicle summary

| | RK-1 rocket |
|---|---|
| Thrust source | 2 × 3110 motors, contra-rotating 9″ props, 6S |
| Control actuators | 2-axis gimbal, 2 servos, 2:1 gears; differential throttle for spin |
| Take-off mass (parts list) | ≈ 1.06 kg |
| Thrust-to-weight | ≈ 2.5 (target ≥ 2) |
| Controller | Teensy 4.1, 500 Hz, IMU |
| Link | ExpressLRS |
| Run time | ≈ 6 to 8 min hover |
| Recovery | tether, landing legs (propulsive landing under pilot control) |
| Attitude reference | accelerometer + gyro (no magnetometer) |

Numbers in the table come from the parts-list JSON file.

## Deliverables of this repository

1. Model: [rocket](../web/rocket.html) in three.js, parameterised, plus **[print-ready STL files](cad-parts.md)** for RK-1.
2. Procedures: build guide, test procedures and gates, checklists.
3. Components: parts list with masses, wiring, pin map.
4. Software: a portable tested core plus a Teensy 4.1 project (RK-1).
5. Tutorials: build wizard, PID lab, gimbal lab, sizing, wiring.

## Roadmap (suggested order)

| Step | Work | Output |
|---|---|---|
| 0 | Read safety, confirm the [design choices](design-choices.md) and CAD parameters | Updated `spec.js` + parts list |
| 1 | Print and assemble RK-1, gimbal calibration with props off | Gate A |
| 2 | Thrust stand: locked, open-loop sweeps, closed loop on the tilting rig | Gates B to D |
| 3 | Tethered flights, then free flights | Gate E |
