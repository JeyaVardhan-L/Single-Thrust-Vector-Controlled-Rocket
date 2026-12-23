"""Numerical linearisation of the full simulator about hover, to check the LQR model.

Each of the 13 physical states and 3 inputs is perturbed up and down, the nonlinear MuJoCo
simulation (with the gimbal and motor models) is run for one control period, and central
differences give the discrete-time Jacobians. They are compared with the analytic model in
tvcsim.control.lqr, discretised with the same period.

    uv run python -m tvcsim.linearize
"""

from __future__ import annotations

import numpy as np

from tvcsim.control.lqr import discretize, linear_model
from tvcsim.estimator import tilt_angles, tilt_quat
from tvcsim.sim import RocketSim
from tvcsim.vehicle import Vehicle, load_vehicle

N_PHYS = 13  # states 0-12 of the LQR model (the integrators are pure bookkeeping)
HOVER = np.array([0.0, 0.0, 10.0])


def _step(sim: RocketSim, v: Vehicle, x: np.ndarray, u: np.ndarray, dt: float) -> np.ndarray:
    sim.reset(
        pos=HOVER + x[0:3],
        quat=tilt_quat(x[6:8]),
        vel=x[3:6],
        angvel_body=(x[8], x[9], 0.0),
        thrust=v.hover_thrust + x[12],
        gimbal=x[10:12],
    )
    sim.step(u[:2], v.hover_thrust + u[2], 0.0, duration=dt)
    out = np.zeros(N_PHYS)
    out[0:3] = sim.pos - HOVER
    out[3:6] = sim.vel
    out[6:8] = tilt_angles(sim.quat)
    out[8:10] = sim.angvel_body[:2]
    out[10:12] = sim.gimbal.angle
    out[12] = sim.thrust.total - v.hover_thrust
    return out


def numerical_jacobians(v: Vehicle, dt: float, eps: float = 1e-4) -> tuple[np.ndarray, np.ndarray]:
    sim = RocketSim(v, drag=False)
    x0, u0 = np.zeros(N_PHYS), np.zeros(3)
    ad = np.zeros((N_PHYS, N_PHYS))
    bd = np.zeros((N_PHYS, 3))
    for i in range(N_PHYS):
        dx = np.zeros(N_PHYS)
        dx[i] = eps
        ad[:, i] = (_step(sim, v, x0 + dx, u0, dt) - _step(sim, v, x0 - dx, u0, dt)) / (2 * eps)
    for j in range(3):
        du = np.zeros(3)
        du[j] = eps
        bd[:, j] = (_step(sim, v, x0, u0 + du, dt) - _step(sim, v, x0, u0 - du, dt)) / (2 * eps)
    return ad, bd


def analytic_discrete(v: Vehicle, dt: float) -> tuple[np.ndarray, np.ndarray]:
    a, b = linear_model(v)
    ad, bd = discretize(a, b, dt)
    return ad[:N_PHYS, :N_PHYS], bd[:N_PHYS]


def relative_error(num: np.ndarray, ana: np.ndarray) -> float:
    """Largest entry error, relative to the largest entry of the analytic matrix."""
    return float(np.max(np.abs(num - ana)) / np.max(np.abs(ana)))


def main() -> None:
    v = load_vehicle()
    dt = 1.0 / v.control_rate
    an_a, an_b = analytic_discrete(v, dt)
    nu_a, nu_b = numerical_jacobians(v, dt)
    print(f"control period {dt * 1e3:.0f} ms")
    print(f"A: max |numerical - analytic| / max |analytic| = {relative_error(nu_a, an_a):.2e}")
    print(f"B: max |numerical - analytic| / max |analytic| = {relative_error(nu_b, an_b):.2e}")


if __name__ == "__main__":
    main()
