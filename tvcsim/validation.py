"""Plot the simulator against hand-derived answers (the checks in tests/test_physics.py, as figures).

    uv run python -m tvcsim.validation     # writes results/validation.png and results/validation.json

Four panels: free fall against z0 - g t^2 / 2; body rate from a fixed 3 deg gimbal against
-(T L sin d / I) t; the servo's step response against 1 - exp(-t / tau) and its rate-limited full
swing; and the error of a 1 s manoeuvre against the physics timestep.
"""

from __future__ import annotations

import json
import math

import numpy as np

from tvcsim.actuators import Gimbal
from tvcsim.evaluate import REPO
from tvcsim.sim import RocketSim
from tvcsim.vehicle import GRAVITY, load_vehicle

HIGH = (0.0, 0.0, 50.0)


def free_fall(v):
    sim = RocketSim(v, drag=False)
    sim.reset(pos=HIGH)
    t, z = [0.0], [HIGH[2]]
    for _ in range(30):
        sim.step((0, 0), 0.0, duration=0.05)
        t.append(sim.time)
        z.append(sim.pos[2])
    t, z = np.array(t), np.array(z)
    return t, z, HIGH[2] - 0.5 * GRAVITY * t**2


def gimbal_torque(v):
    d = math.radians(3.0)
    gim = np.array([0.0, d])
    sim = RocketSim(v, drag=False)
    sim.reset(pos=HIGH, thrust=v.hover_thrust, gimbal=gim)
    t, w = [0.0], [0.0]
    for _ in range(25):
        sim.step(gim, v.hover_thrust, duration=0.002)
        t.append(sim.time)
        w.append(sim.angvel_body[1])
    t = np.array(t)
    return t, np.array(w), -v.hover_thrust * v.lever_arm * math.sin(d) / v.inertia_lateral * t


def servo(v):
    dt = 1e-3
    out = {}
    g = Gimbal(v.gimbal_time_constant, v.gimbal_rate_limit, v.gimbal_limit)
    step = math.radians(3.0)
    ys = [0.0] + [g.step(np.array([step, 0.0]), dt)[0] for _ in range(150)]
    out["small"] = (np.arange(151) * dt, np.array(ys), step)
    # Full swing from one stop to the other: the first-order response would start at 2 x 0.113 / 0.03
    # = 7.6 rad/s, above the 6.54 rad/s limit, so it starts rate-limited.
    g = Gimbal(v.gimbal_time_constant, v.gimbal_rate_limit, v.gimbal_limit)
    for _ in range(1000):
        g.step(np.array([-v.gimbal_limit, 0.0]), dt)
    ys = [g.angle[0]] + [g.step(np.array([v.gimbal_limit, 0.0]), dt)[0] for _ in range(150)]
    out["full"] = (np.arange(151) * dt, np.array(ys), v.gimbal_limit)
    return out


def convergence(v):
    def run(dt):
        sim = RocketSim(v, physics_dt=dt, drag=False)
        sim.reset(pos=HIGH, thrust=v.hover_thrust, angvel_body=(0.3, 0.0, 0.0))
        sim.step(np.array([0.0, math.radians(1.0)]), v.hover_thrust, duration=1.0)
        return sim.pos.copy(), sim.quat.copy()

    dts = [8e-3, 4e-3, 2e-3, 1e-3, 5e-4]
    ref_p, ref_q = run(2.5e-4)
    res = [run(dt) for dt in dts]
    return (
        np.array(dts),
        np.array([np.linalg.norm(p - ref_p) for p, _ in res]),
        np.array([np.linalg.norm(q - ref_q) for _, q in res]),
    )


def main() -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    v = load_vehicle()
    sim_c, ref_c = "#257de0", "0.2"
    fig, ax = plt.subplots(1, 4, figsize=(16, 3.6))
    t, z, zr = free_fall(v)
    ax[0].plot(t, zr, color=ref_c, lw=1, label="hand-derived: z0 - g t²/2")
    ax[0].plot(t, z, "o", color=sim_c, ms=4, label="simulator")
    ax[0].set(xlabel="time (s)", ylabel="height (m)", title="Free fall")
    tg, w, wr = gimbal_torque(v)
    ax[1].plot(tg * 1e3, wr, color=ref_c, lw=1, label="hand-derived: -(T L sin δ / I) t")
    ax[1].plot(tg * 1e3, w, "o", color=sim_c, ms=4, label="simulator")
    ax[1].set(xlabel="time (ms)", ylabel="pitch rate (rad/s)", title="Fixed 3° gimbal at hover thrust")
    sv = servo(v)
    ts, ys, step = sv["small"]
    ax[2].plot(
        ts * 1e3,
        np.degrees(step * (1 - np.exp(-ts / v.gimbal_time_constant))),
        color=ref_c,
        lw=1,
        label="hand-derived: 1 - exp(-t/τ)",
    )
    ax[2].plot(ts[::6] * 1e3, np.degrees(ys[::6]), "o", color=sim_c, ms=4, label="servo model, 3° step")
    tf, yf, stepf = sv["full"]
    ax[2].plot(tf * 1e3, np.degrees(yf), color="#f47230", lw=1.5, label="servo model, -6.5° to +6.5°")
    ax[2].plot(
        tf * 1e3,
        np.degrees(np.minimum(-stepf + v.gimbal_rate_limit * tf, stepf)),
        color="#f47230",
        lw=0.8,
        ls=":",
        label="rate limit 6.54 rad/s",
    )
    ax[2].set(xlabel="time (ms)", ylabel="gimbal angle (deg)", title="Servo response")
    dts, ep, eq = convergence(v)
    ax[3].loglog(dts * 1e3, ep * 1e3, "o-", color=sim_c, label="position error (mm)")
    ax[3].loglog(dts * 1e3, eq * 1e3, "s-", color="#00b894", label="quaternion error × 1000")
    ax[3].axvline(1.0, color="0.6", lw=0.6, ls="--")
    ax[3].set_xticks([0.5, 1, 2, 4, 8], ["0.5", "1 (used)", "2", "4", "8"])
    ax[3].minorticks_off()
    ax[3].set(
        xlabel="physics timestep (ms)", ylabel="error vs 0.25 ms run", title="Timestep convergence (1 s manoeuvre)"
    )
    for a in ax:
        a.legend(frameon=False, fontsize=7)
    fig.tight_layout()
    out = REPO / "results"
    out.mkdir(exist_ok=True)
    fig.savefig(out / "validation.png", dpi=110)
    plt.close(fig)
    i1 = int(np.where(np.isclose(dts, 1e-3))[0][0])
    summary = {
        "free_fall_max_error_m": float(np.abs(z - zr).max()),
        "gimbal_rate_max_rel_error": float(np.abs(w[1:] - wr[1:]).max() / np.abs(wr[1:]).max()),
        "servo_small_step_max_error_rad": float(np.abs(ys - step * (1 - np.exp(-ts / v.gimbal_time_constant))).max()),
        "convergence_dt_ms": [float(x * 1e3) for x in dts],
        "convergence_position_error_m": [float(x) for x in ep],
        "convergence_quaternion_error": [float(x) for x in eq],
        "default_dt_position_error_m": float(ep[i1]),
        "default_dt_quaternion_error": float(eq[i1]),
    }
    (out / "validation.json").write_text(json.dumps(summary, indent=1))
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
