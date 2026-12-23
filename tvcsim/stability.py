"""Linear stability of the PID cascade against servo lag, one horizontal axis.

The PID loops (position PID -> tilt P -> rate PI -> gimbal) are closed around the hover model of
tvcsim.control.lqr for the x axis, discretised at the control rate, with saturation and delays left
out. The largest closed-loop eigenvalue magnitude above 1 means the loop is unstable. The servo
time constant is raised until that happens.

    uv run python -m tvcsim.stability
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from scipy.linalg import expm

from tvcsim.control.pid import PidGains
from tvcsim.vehicle import GRAVITY, Vehicle, load_vehicle

REPO = Path(__file__).resolve().parents[1]


def max_eigenvalue(v: Vehicle, p: PidGains, tau: float) -> float:
    g, dt = GRAVITY, 1.0 / v.control_rate
    k = v.mass * g * v.lever_arm / v.inertia_lateral
    # Plant state (x, vx, theta_y, omega_y, delta_y), input delta_y command.
    a = np.zeros((5, 5))
    b = np.zeros((5, 1))
    a[0, 1], a[1, 2], a[1, 4], a[2, 3], a[3, 4], a[4, 4] = 1.0, g, g, 1.0, -k, -1.0 / tau
    b[4, 0] = 1.0 / tau
    m = np.zeros((6, 6))
    m[:5, :5], m[:5, 5:] = a, b
    e = expm(m * dt)
    ad, bd = e[:5, :5], e[:5, 5:]
    # Closed loop on z = (x, vx, theta, omega, delta, position integral, rate integral), reference 0.
    eye = np.eye(7)
    acc = -p.pos_kp * eye[0] - p.pos_kd * eye[1] + eye[5]
    rate_err = p.att_kp * (acc / g - eye[2]) - eye[3]
    alpha = p.rate_kp * rate_err + eye[6]
    f = np.zeros((7, 7))
    f[:5, :5] = ad
    f[:5, :] += bd @ (-alpha / k)[None, :]
    f[5] = eye[5] - p.pos_ki * dt * eye[0]
    f[6] = eye[6] + p.rate_ki * dt * rate_err
    return float(np.max(np.abs(np.linalg.eigvals(f))))


def critical_tau(v: Vehicle, p: PidGains, lo: float = 0.01, hi: float = 1.0) -> float:
    """Smallest servo time constant (s) at which the linear loop becomes unstable (bisection)."""
    if max_eigenvalue(v, p, hi) <= 1.0:
        return float("inf")
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        lo, hi = (mid, hi) if max_eigenvalue(v, p, mid) <= 1.0 else (lo, mid)
    return hi


def main() -> None:
    v = load_vehicle()
    tuned_path = REPO / "results" / "tuning" / "PID.json"
    sets = {"hand design": PidGains()}
    if tuned_path.exists():
        tuned = PidGains(**json.loads(tuned_path.read_text())["best_params"])
        sets["tuned"] = tuned
        # Which tuned change costs the margin: the position loop alone, then the rate loop alone.
        sets["hand + tuned position loop"] = PidGains(pos_kp=tuned.pos_kp, pos_ki=tuned.pos_ki, pos_kd=tuned.pos_kd)
        sets["hand + tuned rate loop"] = PidGains(rate_kp=tuned.rate_kp, rate_ki=tuned.rate_ki)
    for name, p in sets.items():
        print(f"PID {name:27s}: linear loop unstable above servo time constant {critical_tau(v, p) * 1e3:.0f} ms")


if __name__ == "__main__":
    main()
