"""Phase 2 exercises: PID and LQR for one tilt axis.

Fill in each function, then run `uv run pytest exercises/phase_2`. The derivations are in
docs/learn/phase-2.md. Use NumPy only (no scipy.linalg.solve_discrete_are: write the iteration).
"""

from __future__ import annotations

import numpy as np


class Pid:
    """PID on an error with derivative on a measured rate, output limit and anti-windup.

    update(err, rate, dt) returns kp*err + integral - kd*rate, clipped to [-out_max, out_max].
    The integral (ki*err integrated over time) is clamped to [-i_max, i_max] and is not
    advanced on a step where the output is saturated and err has the same sign as the output.
    """

    def __init__(self, kp: float, ki: float, kd: float, out_max: float, i_max: float):
        raise NotImplementedError

    def update(self, err: float, rate: float, dt: float) -> float:
        raise NotImplementedError


def gimbal_for_angular_acceleration(alpha: float, inertia: float, thrust: float, lever_arm: float) -> float:
    """Small-angle gimbal command that gives angular acceleration alpha (sign: docs/conventions.md)."""
    raise NotImplementedError


def single_axis_model(mass: float, lever_arm: float, inertia: float, tau_gimbal: float) -> tuple[np.ndarray, np.ndarray]:
    """Continuous A (5x5), B (5x1) for state (x, vx, theta_y, omega_y, delta_y), input delta_y command, at hover."""
    raise NotImplementedError


def zoh(a: np.ndarray, b: np.ndarray, dt: float) -> tuple[np.ndarray, np.ndarray]:
    """Zero-order-hold discretisation. Hint: the matrix exponential of [[A, B], [0, 0]] * dt."""
    raise NotImplementedError


def controllability_matrix(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """[B, AB, A^2 B, ..., A^(n-1) B]."""
    raise NotImplementedError


def dlqr(ad: np.ndarray, bd: np.ndarray, q: np.ndarray, r: np.ndarray, iters: int = 5000) -> np.ndarray:
    """Discrete LQR gain K (u = -K x) by iterating the Riccati difference equation to convergence."""
    raise NotImplementedError
