# Phase 2: classical control and a fair test

> Written on revision A. The numbers below are that vehicle's; current results are in [results/test](../../results/test/README.md).

Written for a computer-science student new to control theory. Phase 1 built a simulator you can trust; this phase
builds two classical controllers for it, PID and LQR, and a test that can tell them apart honestly.

## 1. Controllers never see the truth

A real flight computer knows only what its sensors say. So the controllers here read **estimates**:

- The **IMU** (`tvcsim/sensors.py`) gives body rates from the gyro and specific force from the accelerometer, with
  the ICM-42688-P datasheet noise, a constant gyro bias, and a 2 ms delay.
- A **position fix** (RTK GNSS or motion capture class: 2 cm noise; 50 Hz and 20 ms delay on revision A, 20 Hz and 100 ms on revision B) gives position. The u-blox
  GPS in RK-1's parts list is metre-level and could not hold a hover to decimetres; this is an assumption to revisit.

### Why the firmware's attitude filter was not enough

The firmware uses a Mahony filter: integrate the gyro, and pull the estimate toward "up" as measured by the
accelerometer. That assumes the accelerometer measures gravity. In flight it does not: it measures
`(thrust + drag) / m`, which points along the body axis whatever the tilt. When the vehicle leans 3° to accelerate
sideways, the accelerometer still says "upright", and the filter drags its estimate toward level. In the first
version of this simulator that gave 1 to 3° of tilt error and a position loop that oscillated.

### What the estimator does instead (`tvcsim/estimator.py`)

A Kalman filter per world axis tracks position, velocity and an **acceleration bias** `b`, driven by the
accelerometer rotated into the world frame and corrected by the position fix. If the attitude estimate is wrong by a
small rotation `φ`, the rotated accelerometer is wrong by

```
R_est f = (I + [φ]x) R f   →   horizontal error = g (φ_y, −φ_x)
```

so the filter's `b` measures the tilt error. The attitude estimate is rotated by `−k φ` each step, and the same
correction is integrated into a gyro-bias estimate. Tested: with the datasheet-maximum gyro bias unknown at start,
the tilt error peaks at 0.7° and settles below 0.2°; in a 5° tilted open-loop hover it stays below 0.5°
(`tests/test_estimator.py`).

## 2. PID, as a cascade (`tvcsim/control/pid.py`)

PID means: output = `Kp·error + Ki·∫error + Kd·d(error)/dt`. One PID cannot fly this vehicle well because the
physics is a chain: gimbal angle → angular acceleration → rate → tilt → horizontal acceleration → velocity →
position. A **cascade** puts one simple loop around each link, each one faster than the loop outside it:

```
position error ─PID─► desired acceleration ─(÷g)─► desired tilt ─P─► desired rate ─PI─► desired α ─► gimbal
height error   ─PID─► desired vertical acceleration ─► thrust = m (g + a_z) / cos(tilt)
```

The last step inverts the plant: `α = −T L δ / I`, so `δ = −α I / (T L)`. Dividing by the thrust is **gain
scheduling**: at higher thrust the same gimbal angle gives more torque, so less angle is needed.

### Choosing the gains by hand (pole placement)

Treat each loop as if the one inside it were perfect, and pick its bandwidth well below the inner one.

- **Rate loop.** With the inversion, `ω' ≈ α`, and the servo adds a lag `τ = 30 ms`. With `α = K_r (ω_cmd − ω)` the
  closed loop is `τ s² + s + K_r = 0`, so `ω_n = √(K_r/τ)` and `ζ = 1 / (2 √(K_r τ))`. `K_r = 12 /s` gives
  `ω_n = 20 rad/s`, `ζ = 0.83`.
- **Tilt loop.** `θ' = ω`, with `ω = K_a (θ_cmd − θ)`: a first-order loop with bandwidth `K_a = 4 rad/s`, five times
  slower than the rate loop.
- **Position loop.** `x'' = g θ`, so with the tilt loop treated as instant, `x'' = Kp e + Kd e'` is a mass–spring–damper:
  `ω_n = √Kp`, `ζ = Kd / (2√Kp)`. `Kp = 1.2`, `Kd = 1.8` gives `ω_n = 1.1 rad/s`, `ζ = 0.82`, four times slower than
  the tilt loop.
- **Altitude.** `z'' = a_z` directly: `Kp = 4`, `Kd = 3` gives `ω_n = 2`, `ζ = 0.75`.

The integral terms remove steady errors (trim error, wind, mass error) and are kept small so they act slowly.

### Then tuning on data (`tvcsim/tune.py`)

The hand design ignores saturation, delay and noise, so the gains were then refined by a coordinate search on the
**tuning seeds**: try each gain × {0.5, 0.7, 1.4, 2}, keep a change if more tuning episodes succeed, two passes.
The chosen gains and every candidate tried are in `results/tuning/PID.json`. The search raised the position gains
(Kp 1.2 → 2.35, Ki 0.2 → 0.56, Kd 1.8 → 2.52) and the rate loop (Kp 12 → 48, Ki 2 → 4), and won 253 of 280 tuning
episodes against 238 for the hand design. A stiffer loop is not free: section 5 shows what it cost.

### Anti-windup and limits

When the gimbal is at its 6.5° stop, the error does not shrink as fast as the integrator expects, and the
integrator keeps growing ("winds up"). When the error finally reverses, that stored integral holds the gimbal at
the stop far too long. The fix used here is **conditional integration**: do not integrate while the output is
saturated and the error would push it further. Every integrator is also clamped. `tests/test_pid.py` holds a
saturating error for 10 s and checks that the output leaves the limit as soon as the error does.

## 3. LQR (`tvcsim/control/lqr.py`)

LQR picks the feedback `u = −K x` that minimises `Σ (xᵀ Q x + uᵀ R u)`: a weighted sum of how far the state is from
the goal and how hard the actuators work. It handles all the coupled loops at once, but needs a **linear model**.

### Linearising about hover

At hover `T = m g` and all angles are small, so `sin θ ≈ θ`, `cos θ ≈ 1`. With the state
(position, velocity, tilt, rate, gimbal angle, thrust deviation, integral of position error):

```
vx' =  g (θy + δy)          vy' = −g (θx + δx)          vz' = ΔT / m
θ'  =  ω                    ω'  = −(m g L / I) δ
δ'  = (δ_cmd − δ) / τ_g     ΔT' = (ΔT_cmd − ΔT) / τ_m    ξ' = position error
```

The `g δ` term is the gimbal's own side force: tilting the thrust pushes the vehicle sideways before the body has
turned. The actuator lags are part of the state, so LQR knows the servo is not instant.

### Checking the linearisation numerically

`tvcsim/linearize.py` perturbs each state and input of the full nonlinear simulator up and down by 1e-4, runs one
10 ms control period, and takes central differences. The result matches the analytic model discretised with a
zero-order hold to 5e-5 (A) and 1.2e-4 (B) of the largest entry (`tests/test_lqr.py`).

### Controllability

A system is controllable if the inputs can move the state anywhere. The test is the rank of
`[B, AB, A²B, …, A¹⁵B]`, which must be 16. The powers of `A` span many orders of magnitude, so a naive rank test
fails numerically; the code normalises each block, and also runs the Popov–Belevitch–Hautus test (for each
eigenvalue `λ` of `A`, `[A − λI, B]` must have full rank). Both pass.

### Choosing Q and R (Bryson's rule)

Set each diagonal weight to `1 / (largest acceptable value)²`: 0.3 m of position error, 1 m/s of velocity, 10° of
tilt, 1.5 rad/s of rate, 6.5° of gimbal, 6 N of thrust deviation; and for inputs, the gimbal limit and 8 N. This puts
every term in the cost on the same "fraction of what I can tolerate" scale. The weights were then scaled with the
same coordinate search as the PID gains (`results/tuning/LQR.json`). Only three changes helped: a looser position
weight (0.3 → 0.42 m), a looser rate weight (1.5 → 2.1 rad/s) and a cheaper thrust input (8 → 16 N); 232 of 280
tuning episodes against 227 at the start.

### Integral action

Plain LQR on this model leaves a steady error under constant wind or a wrong mass. Adding the integral of the
position error as three extra states (often called LQI) removes it; the integrator is clamped and frozen while an
output saturates, like the PID's.

## 4. A fair test (`docs/evaluation.md`)

A comparison is only fair if the test was fixed before the results were known and the same for everyone:

- Seven scenarios, each a random draw from stated ranges.
- **Tuning seeds** (0–99) for choosing gains, and **held-out seeds** (100000–100199) used only for the final table.
  Tuning on the test seeds would measure how well you memorised them.
- Paired cases: seed `k` of a scenario is the same wind, push and noise for every controller.
- Success rate with a **95 % Wilson interval**. With `n = 200` and `p̂` successes,
  `centre = (p̂ + z²/2n) / (1 + z²/n)`, `half-width = z √(p̂(1−p̂)/n + z²/4n²) / (1 + z²/n)`, `z = 1.96`. Unlike the
  simple `p̂ ± 1.96 √(p̂(1−p̂)/n)`, it stays inside [0, 1] and is not zero-width at 0 % or 100 %.

## 5. Results, and what they teach

The held-out table and its discussion are in `results/test/README.md`. In short:

| Scenario | PID | LQR |
|---|---|---|
| nominal, mass error | 100 % | 100 % |
| initial tilt 10–30° | 99.5 % | 87.5 % |
| push 0.5–3 N | 48.5 % | 26.5 % |
| wind 1–6 m/s | 83.5 % | 79.0 % |
| sensor noise × 3–10 | 97.5 % | 86.5 % |
| slow servo × 2–5 | 91.5 % | 100 % |

Three lessons:

1. **"Optimal" is optimal for the model.** LQR minimises its cost for the linear model without limits. After a big
   push the gimbal sits on its stop and LQR, chasing a 1.3 m position error, leans past 40°. The PID cascade looks
   less sophisticated, but its 15° cap on the tilt set-point is a constraint LQR does not know about.
2. **Tuning on a benchmark spends margin.** The coordinate search made the PID's position loop stiffer, which helped
   pushes and wind but moved the servo-lag stability limit from 161 ms to 153 ms (`uv run python -m tvcsim.stability`;
   the position-loop change alone gives 137 ms). Every slow-servo failure is above 134 ms.
3. **Report where things break, not only averages.** `results/test/breakdown.md` bins success by disturbance size:
   both controllers are perfect for small pushes and both are at 0 % above 2.3 N. The interesting part is the
   middle, where they differ.

## Map: idea to file

| Idea | File |
|---|---|
| IMU and position fix | `tvcsim/sensors.py` |
| Attitude, position and bias estimation | `tvcsim/estimator.py` |
| Controller interface | `tvcsim/control/base.py` |
| Cascaded PID with anti-windup | `tvcsim/control/pid.py` |
| Linear model, controllability, LQR | `tvcsim/control/lqr.py` |
| Numerical linearisation | `tvcsim/linearize.py` |
| Scenarios | `tvcsim/scenarios.py` |
| One episode, success test, metrics | `tvcsim/episode.py` |
| Tuning on tuning seeds | `tvcsim/tune.py` |
| Held-out evaluation, table, plots | `tvcsim/evaluate.py` |
| Success against disturbance size | `tvcsim/breakdown.py` |
| One episode plotted for each controller | `tvcsim/plot_episode.py` |
| Linear servo-lag limit of the PID | `tvcsim/stability.py` |
| Protocol | `docs/evaluation.md` |

## Three things you are likely to be asked in an interview

1. **"Why cascade the PID loops, and how do you pick the gains?"** Each loop controls one integrator in the chain
   from gimbal to position; making each loop several times slower than the one inside lets you design them one at a
   time (inner loop treated as ideal) by pole placement, then check the whole thing in simulation.
2. **"What is integrator wind-up and how do you prevent it?"** When the actuator saturates, the integral keeps
   growing on an error the actuator cannot remove; when the error reverses the stored integral overshoots. Clamp the
   integrator and stop integrating while saturated in the same direction (or bleed it back, "back-calculation").
3. **"How do you choose Q and R in LQR?"** Start from Bryson's rule (1 / max acceptable value squared for each
   state and input) so the terms are comparable, then adjust the ratios on simulation. Q large relative to R means
   aggressive control; check actuator saturation, because LQR's optimality assumes no limits.

Exercises: `exercises/phase_2/control.py` (run `uv run pytest exercises/phase_2`).
