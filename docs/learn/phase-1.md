# Phase 1: a simulated rocket you can trust

> Written on revision A. The numbers below are that vehicle's; current results are in [results/test](../../results/test/README.md).

Written for a computer-science student who has not done control theory. Read it top to bottom; each idea
builds on the one before. Numbers are RK-1's (from `tvcsim/config/rk1.toml`).

## 1. The vehicle as one rigid body

A rigid body moving in 3D has 12 state numbers: position (3), velocity (3), attitude (3 angles, stored as a
4-number quaternion to avoid singularities) and angular velocity (3). Newton gives the translation:

```
m a = sum of forces            (thrust + gravity + drag + pushes)
```

and Euler gives the rotation about the centre of mass (CoM):

```
I dw/dt + w x (I w) = sum of torques about the CoM
```

For RK-1, `m = 1.06 kg` and the inertia `I` is a diagonal matrix `diag(0.0208, 0.0208, 0.0044) kg m^2`:
the same about any horizontal axis (the vehicle is nearly symmetric) and smaller about its long axis.

### Worked: where the CoM is and what the inertia is

Split the vehicle into point masses `m_i` at positions `r_i` (`tvcsim/mass_properties.py` does this from the
parts list). Then

```
CoM          z_c = sum(m_i z_i) / sum(m_i)
inertia      I_xx = sum m_i ((y_i - y_c)^2 + (z_i - z_c)^2)
```

A long rod or a ring is many points, so its own inertia comes out automatically (no separate parallel-axis term).
Result: CoM 237.8 mm above the ground, 88 mm above the gimbal pivot (`L = 0.088 m`).

## 2. How a tilted thrust makes torque

The thrust `T` acts at the gimbal pivot, a distance `L` below the CoM along the body axis. Tilting the motor by a
small angle `δ` tilts the thrust; the sideways part `T sin δ` acts on a lever `L`:

```
r = (0, 0, -L),   F = T (sin δ, 0, cos δ)
M = r x F = (0, -L T sin δ, 0)
|M| = T L sin δ ≈ T L δ
angular acceleration  α = T L δ / I
```

At hover (`T = m g = 10.4 N`) the "plant gain" is `T L / I = 10.4 × 0.088 / 0.0208 = 44 rad/s^2` per radian of
gimbal. At the 6.5° limit that is `α = 44 × 0.113 = 5.0 rad/s^2`. The negative sign matters: because the pivot is
*below* the CoM, a positive gimbal angle about an axis gives a negative torque about it (`docs/conventions.md`).

The same side force also pushes the CoM sideways: `a = T sin δ / m`. The tests check both
(`tests/test_physics.py::test_angular_acceleration_from_fixed_gimbal`).

## 3. Why the uncontrolled rocket falls over (and why it is not a pendulum)

It is tempting to call a rocket with its thrust below the CoM an inverted pendulum. In free flight that is wrong.
Gravity acts at the CoM, so it makes no torque. Thrust along the body axis passes through the CoM, so it makes no
torque either. With the gimbal centred the attitude is **neutrally stable**: a tilt stays a tilt.

But nothing pulls it back, and every small torque adds up. In equations, for one axis:

```
θ'' = (T L / I) δ + disturbance
```

That is a **double integrator**: a constant torque from a 0.5° trim error gives a tilt that grows like `t^2`.
Once tilted, the thrust points sideways, the vehicle slides, the vertical thrust `T cos θ` drops below the weight,
and it comes down. The demo (`media/uncontrolled.gif`, made by `tvcsim/demo.py`) shows exactly this.

The inverted-pendulum picture is right only when the pivot is held (a test stand), because then the stand supplies
the force that makes gravity's torque about the pivot real.

## 4. Feasibility: what task can this vehicle do?

```
thrust-to-weight = T_max / (m g) = 26 / 10.41 = 2.5
```

Above 1.3 the vehicle can hover with margin to tilt, correct and arrest a descent, so the task is hover, hold
position and land softly (`tvcsim/feasibility.py`). Below that it would be attitude-only on a stand. The vehicle
is not changed to make the task easier.

## 5. Actuators are not instant

Real servos and motors lag. Each is modelled as a **first-order lag**: `x' = (u - x) / τ`. With the command `u`
held constant for a step `dt`, the exact solution is

```
x(t + dt) = x(t) + (1 - e^(-dt/τ)) (u - x(t))
```

so after one time constant `τ` the output reaches `1 - e^-1 = 63 %` of a step. The servo has `τ = 30 ms` and a
slew limit of 6.5 rad/s (servo 0.08 s per 60° through the 2:1 gear). The motors have `τ = 50 ms`. Using the exact
update (not `x += dt (u - x)/τ`) makes the actuator independent of the physics step size.

## 6. Roll: the axis the gimbal cannot reach

A single thrust vector through the body axis cannot twist the vehicle about that axis. RK-1 has two motors turning
opposite ways; speeding one up and slowing the other changes the reaction torques, `M_roll = k_q ΔT`. Every
controller in the benchmark uses the same simple roll-rate damper, so roll is handled but not compared.

## 7. Trusting the simulator

A simulator is only useful if it is right where you can check it. `tests/test_physics.py` compares it with
hand-derived answers:

| Check | Hand answer | Tolerance and why |
|---|---|---|
| Free fall 1 s | `z = z0 - g t^2 / 2` | 1e-6 m: RK4 is exact for constant acceleration |
| Hover | net force 0 | < 1 mm drift in 2 s |
| Fixed gimbal | `α = T L sin δ / I`, `a = T sin δ / m` | 0.5 %: measured over 20 ms where the angle change is tiny |
| Roll | `α = k_q ΔT / I_z` | 0.5 % |
| Servo step | `1 - e^(-t/τ)` | 1e-9 rad: the update is exact |
| Full servo swing | starts at exactly the rate limit | relative 1e-9 |
| Drag | terminal speed `sqrt(2 m g / (ρ C_d A))` | 0.5 % after 10 time constants |
| Timestep | errors shrink as `dt` shrinks | 1 ms run within 1 mm of a 0.25 ms run |

The timestep test shows position converges at first order: forces are computed once per step and held, so the
error is proportional to `dt`. At 1 ms it is below a millimetre after a 1 s manoeuvre.

## Map: idea to file

| Idea | File |
|---|---|
| Parameters with labels and sources | `tvcsim/config/rk1.toml`, `tvcsim/vehicle.py` |
| CoM and inertia from the parts list | `tvcsim/mass_properties.py` |
| Thrust-to-weight and task choice | `tvcsim/feasibility.py` |
| MuJoCo body, contacts, picture | `tvcsim/model.py` |
| Thrust at the pivot, drag, wind, pushes | `tvcsim/sim.py` |
| Servo and motor lag | `tvcsim/actuators.py` |
| Frames and signs | `docs/conventions.md` |
| Validation | `tests/test_physics.py`, `tests/test_vehicle.py` |
| Demo | `tvcsim/demo.py` → `media/uncontrolled.gif` |

## Three things you are likely to be asked in an interview

1. **"Why does a TVC rocket need active control?"** In free flight the attitude is neutrally stable, not
   pendulum-unstable: no force makes torque when the gimbal is centred, so any disturbance torque integrates twice
   into a growing tilt, and a tilted thrust vector costs altitude and drives the vehicle sideways.
2. **"How does the gimbal angle turn into angular acceleration?"** `α = T L sin δ / I`; it scales with thrust,
   which is why gains are often scheduled with throttle, and with the lever arm, which is why the CoM position
   matters.
3. **"How do you know your simulator is right?"** Compare against cases with closed-form answers (free fall,
   hover, fixed-input acceleration, actuator step, terminal velocity) with stated tolerances, and show that
   results converge as the timestep shrinks.

Exercises: `exercises/phase_1/physics.py` (run `uv run pytest exercises/phase_1`).
