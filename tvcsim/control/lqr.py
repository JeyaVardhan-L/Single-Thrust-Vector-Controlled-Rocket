"""LQR with integral action, designed on the model linearised about hover.

State (16), all deviations from hover at the reference, world axes with yaw removed:
    0-2   position error p - p_ref                      m
    3-5   velocity error v - v_ref                      m/s
    6-7   tilt about body x, y (theta)                  rad
    8-9   body rate about x, y (omega)                  rad/s
    10-11 gimbal angle (actuator state)                 rad
    12    thrust deviation from hover (actuator state)  N
    13-15 integral of the position error                m s
Input (3): gimbal commands (2) in rad, thrust command deviation (1) in N.

Linear model at hover (T = m g, small angles; signs from docs/conventions.md):
    vx' =  g (theta_y + delta_y)        vy' = -g (theta_x + delta_x)       vz' = dT / m
    theta' = omega                      omega' = -(m g L / I) delta
    delta' = (delta_cmd - delta) / tau_g                 dT' = (dT_cmd - dT) / tau_m
Roll and yaw are left out: roll is the shared damper's job and yaw is not controlled.

The controller cannot measure the actuator states; it runs the same first-order models on its
own commands, which is information every controller has.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy.linalg import expm, solve_discrete_are

from tvcsim.control.base import Command, Reference
from tvcsim.estimator import Estimate
from tvcsim.vehicle import GRAVITY, Vehicle

NX, NU = 16, 3


def linear_model(v: Vehicle) -> tuple[np.ndarray, np.ndarray]:
    """Continuous-time A, B about hover."""
    g = GRAVITY
    a = np.zeros((NX, NX))
    b = np.zeros((NX, NU))
    a[0:3, 3:6] = np.eye(3)
    a[3, 7] = g
    a[3, 11] = g
    a[4, 6] = -g
    a[4, 10] = -g
    a[5, 12] = 1.0 / v.mass
    a[6:8, 8:10] = np.eye(2)
    k = v.mass * g * v.lever_arm / v.inertia_lateral
    a[8, 10] = -k
    a[9, 11] = -k
    a[10, 10] = a[11, 11] = -1.0 / v.gimbal_time_constant
    b[10, 0] = b[11, 1] = 1.0 / v.gimbal_time_constant
    a[12, 12] = -1.0 / v.thrust_time_constant
    b[12, 2] = 1.0 / v.thrust_time_constant
    a[13:16, 0:3] = np.eye(3)
    return a, b


def discretize(a: np.ndarray, b: np.ndarray, dt: float) -> tuple[np.ndarray, np.ndarray]:
    """Zero-order-hold discretisation through the matrix exponential of [[A, B], [0, 0]]."""
    m = np.zeros((NX + NU, NX + NU))
    m[:NX, :NX] = a
    m[:NX, NX:] = b
    e = expm(m * dt)
    return e[:NX, :NX], e[:NX, NX:]


def controllability_rank(a: np.ndarray, b: np.ndarray) -> int:
    """Rank of the controllability matrix [B, AB, ..., A^(n-1) B].

    The powers of A span many orders of magnitude here, so each block is normalised before the
    rank is taken; the rank (not the scale) is what matters.
    """
    blocks = [b]
    for _ in range(a.shape[0] - 1):
        nxt = a @ blocks[-1]
        n = np.linalg.norm(nxt)
        blocks.append(nxt / n if n > 0 else nxt)
    return int(np.linalg.matrix_rank(np.hstack(blocks)))


def uncontrollable_modes(a: np.ndarray, b: np.ndarray, tol: float = 1e-9) -> list[complex]:
    """Popov-Belevitch-Hautus test: eigenvalues lam where [A - lam I, B] loses rank."""
    n = a.shape[0]
    bad = []
    for lam in np.linalg.eigvals(a):
        s = np.linalg.svd(np.hstack([a - lam * np.eye(n), b]), compute_uv=False)
        if s[-1] < tol * s[0]:
            bad.append(complex(lam))
    return bad


@dataclass
class LqrWeights:
    """Bryson's rule: each weight is 1 / (largest acceptable value)^2."""

    pos: tuple[float, float, float] = (0.3, 0.3, 0.2)
    vel: tuple[float, float, float] = (1.0, 1.0, 0.5)
    tilt: float = np.radians(10.0)
    rate: float = 1.5
    gimbal: float = np.radians(6.5)
    thrust: float = 6.0
    integral: tuple[float, float, float] = (0.6, 0.6, 0.3)
    gimbal_cmd: float = np.radians(6.5)
    thrust_cmd: float = 8.0

    def matrices(self) -> tuple[np.ndarray, np.ndarray]:
        qd = np.concatenate(
            [
                self.pos,
                self.vel,
                [self.tilt] * 2,
                [self.rate] * 2,
                [self.gimbal] * 2,
                [self.thrust],
                self.integral,
            ]
        )
        rd = np.array([self.gimbal_cmd, self.gimbal_cmd, self.thrust_cmd])
        return np.diag(1.0 / qd**2), np.diag(1.0 / rd**2)


def design(v: Vehicle, weights: LqrWeights | None = None) -> np.ndarray:
    a, b = linear_model(v)
    if uncontrollable_modes(a, b):
        raise RuntimeError("linear model is not controllable")
    ad, bd = discretize(a, b, 1.0 / v.control_rate)
    q, r = (weights or LqrWeights()).matrices()
    p = solve_discrete_are(ad, bd, q, r)
    return np.linalg.solve(r + bd.T @ p @ bd, bd.T @ p @ ad)


class Lqr:
    name = "LQR"

    def __init__(self, vehicle: Vehicle, weights: LqrWeights | None = None, integral_limit: float = 1.0):
        self.v = vehicle
        self.weights = weights or LqrWeights()
        self.k = design(vehicle, self.weights)
        self.dt = 1.0 / vehicle.control_rate
        self.integral_limit = integral_limit
        self.reset()

    def reset(self) -> None:
        self.gimbal_model = np.zeros(2)
        self.thrust_model = 0.0
        self.integral = np.zeros(3)

    def state(self, est: Estimate, ref: Reference) -> np.ndarray:
        c, s = np.cos(est.yaw), np.sin(est.yaw)
        rz = np.array([[c, s, 0.0], [-s, c, 0.0], [0.0, 0.0, 1.0]])  # world -> heading frame
        x = np.zeros(NX)
        x[0:3] = rz @ (est.pos - ref.pos)
        x[3:6] = rz @ (est.vel - ref.vel)
        x[6:8] = est.tilt
        x[8:10] = est.rate[:2]
        x[10:12] = self.gimbal_model
        x[12] = self.thrust_model
        x[13:16] = self.integral
        return x

    def act(self, est: Estimate, ref: Reference) -> Command:
        v = self.v
        x = self.state(est, ref)
        u = -self.k @ x
        gimbal = np.clip(u[:2], -v.gimbal_limit, v.gimbal_limit)
        thrust = float(np.clip(v.hover_thrust + u[2], 0.0, v.thrust_max))
        saturated = np.any(gimbal != u[:2]) or thrust != v.hover_thrust + u[2]
        if not saturated:
            self.integral = np.clip(self.integral + x[0:3] * self.dt, -self.integral_limit, self.integral_limit)
        ag = 1 - np.exp(-self.dt / v.gimbal_time_constant)
        at = 1 - np.exp(-self.dt / v.thrust_time_constant)
        self.gimbal_model += ag * (gimbal - self.gimbal_model)
        self.thrust_model += at * ((thrust - v.hover_thrust) - self.thrust_model)
        return Command(gimbal=gimbal, thrust=thrust)
