# Frames, units and signs (simulator and controllers)

Everything in `tvcsim/` uses SI units: m, kg, s, N, rad. Degrees appear only in printed output and docs.

## Frames

| Frame | Origin | Axes |
|---|---|---|
| World | On the ground plane below the start point | x, y horizontal, **z up** (gravity is −9.81 m/s² along z) |
| Body | Vehicle centre of mass (CoM) | **z along the nose (up when upright)**, x and y lateral; right-handed |

The gimbal pivot is on the body z axis at `(0, 0, −L)`, with `L = com_height − gimbal_pivot_height = 0.088 m`.
The centre of pressure for drag is at `(0, 0, +0.06)` m.

MuJoCo stores the attitude as a unit quaternion `(w, x, y, z)` that rotates body vectors into the world frame.
The free joint's linear velocity is the CoM velocity in the **world** frame; its angular velocity is in the **body** frame.

**Mapping to the firmware.** The firmware (`firmware/lib/tvc_core/ahrs.h`) uses aerospace FRD with body X along the nose and world NED (z down).
The simulator's body z is the firmware's body X. Any controller ported back to the firmware has to be rotated accordingly; this is done once, in Phase 5.

**Phase 5 mapping.** The C flight code (`firmware/lib/tvc_c`) works in the simulator's frames.
`tvc_imu_frd_to_sim` turns an IMU sample in FRD axes into simulator axes with the cyclic permutation `sim = (frd_y, frd_z, frd_x)`.
A cyclic permutation is a proper rotation, so handedness is kept; `firmware/test/tvc_board_tests.c` checks this.
It also converts acceleration from g to m/s².
The gimbal servo order and signs are not derived from this mapping: they are measured in the Gate A sign test and set in `tvc_servo_map`.

## Gimbal angles

`δ = (δx, δy)`: rotation of the thrust direction about body x, then about body y.

```
thrust direction (body) = (sin δy cos δx, −sin δx, cos δy cos δx)
torque about the CoM    = (0, 0, −L) × T · direction
                        ≈ (−T L δx, −T L δy, 0)        for small angles
```

So **a positive gimbal angle about a body axis gives a negative torque about that axis**, because the pivot is below the CoM.
Limits: |δx|, |δy| ≤ 0.1134 rad (6.5°) each, applied per axis (a square, not a circle).

## Attitude error used by the controllers

Tilt is the angle between body z and world z: `tilt = acos(R[2,2])`, with `R` the body-to-world rotation matrix.
Small-angle attitude about body x and y is taken from the quaternion vector part: `θx ≈ 2 q_x`, `θy ≈ 2 q_y` when yaw is small.

## Thrust and roll

`T` is the total thrust of the coaxial pair, `0 ≤ T ≤ T_max = 19.2 N`.
`ΔT` is the upper-minus-lower motor thrust difference; each motor stays within `[0, T_max/2]`, so `|ΔT| ≤ min(T, T_max − T)`.
Roll torque about body z is `k_q ΔT` with `k_q = 0.015 m`; positive `ΔT` gives positive roll acceleration.

**Roll is not steered by the gimbal.** A single thrust vector that passes through the body axis cannot make torque about that axis.
RK-1 controls roll with differential thrust. In the benchmark every controller shares the same simple roll-rate damper on `ΔT`, so the comparison is about pitch, yaw and position.
The contra-rotating props cancel most of each other's angular momentum, so gyroscopic coupling is neglected.

## Neglected effects (stated, not hidden)

- The motor assembly's own inertia and its reaction torque on the body when the gimbal swings.
- The CoM shift when the motor assembly tilts (≈ 0.22 kg, its centre of mass a few mm from the pivot).
- Prop wash interaction with the ground (ground effect) and rotor inflow changes with forward speed.
- Battery voltage sag (thrust per command is constant).
- Flexibility of the rods, legs and gimbal; linkage play.
