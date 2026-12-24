# Sizing equations

Calculators: [sizing page](../../web/theory.html#sizing), [gimbal lab](../../web/theory.html#gimbal). All SI units.

## Mass, CG, inertia

```
m   = Σ mi
y_cg = Σ (mi yi) / m
I    = Σ (Ii + mi di²)       di = distance of part i from the CG, perpendicular to the rotation axis
```

Solid rod, length `ℓ`: `I = m ℓ² / 12` about the centre. Ring of radius `R` about a diameter: `m R² / 2`.

## Thrust and weight

```
TWR = T / (m g)           g = 9.81 m/s²
a   = T/m − g             (vertical, at lift-off)
```

## Electric hover (RK-1)

```
A      = π R_prop²                          disk area of one prop (coaxial pair: use one disc)
P_ideal = T^{3/2} / √(2 ρ A)                ideal hover power
P_elec ≈ P_ideal / FoM                      FoM ≈ 0.55 for a coaxial pair with 10 in props
flight time ≈ 0.8 · capacity (Ah) / (P_elec / V)
```

## TVC gimbal

```
side force   F = T sin δ
torque       M = T L sin δ
accel        α = M / I = G δ,   G = T L / I
holding      M_servo = (T d sin δ + friction) / ratio    d = thrust-line offset from the pivot
gear         ratio = N_sector / N_pinion,   centre distance = module (N1 + N2) / 2
servo step   gimbal step = (servo step) / ratio
```

## Structure

```
Euler column buckling   P_cr = π² E I / (K L)²
Rod second moment       I = π d⁴ / 64
Leg tip-over angle      atan( foot radius / CG height )
```

## Battery

```
Capacity (Ah) · voltage = energy (Wh)
Flight time ≈ 0.8 · capacity / average current        (the 0.8 keeps 20 % reserve)
C-rating needed = peak current / capacity (Ah)
```

## Worked example: RK-1 hover

m = 1.11 kg → weight 10.9 N. T_max = 19.2 N → TWR 1.76, hover throttle ≈ 75 %. A = π (0.127)² = 0.0507 m², `P_ideal = 10.9^1.5 / √(2 × 1.2 × 0.0507) ≈ 103 W`, `P_elec ≈ 187 W` at FoM 0.55 → 16.9 A on 3S → ≈ 6 min with 80 % of 2.2 Ah.

Gimbal: L = 0.078 m, I = 0.019 kg·m² → `G = T L / I = 45 rad/s²` at hover. At δ = 6.5°: `M = 10.9 × 0.078 × 0.113 = 0.096 N·m`, `α = 5 rad/s²`. Servo needs ±16° (ratio 2.3).
