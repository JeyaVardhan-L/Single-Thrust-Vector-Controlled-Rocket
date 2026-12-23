"""Phase 1 exercises: the physics the simulator is checked against.

Fill in each function. Use SI units. Run `uv run pytest exercises/phase_1` to check.
The derivations are in docs/learn/phase-1.md; try them on paper before looking.
"""

from __future__ import annotations

import numpy as np

G = 9.81


def free_fall_height(z0: float, t: float) -> float:
    """Height after falling from rest for t seconds, no drag."""
    raise NotImplementedError


def hover_thrust(mass: float) -> float:
    """Thrust that holds the vehicle still, upright."""
    raise NotImplementedError


def thrust_direction(dx: float, dy: float) -> np.ndarray:
    """Unit thrust direction in the body frame after rotating +z about body x by dx, then about body y by dy."""
    raise NotImplementedError


def torque_about_com(thrust: float, lever_arm: float, dx: float, dy: float) -> np.ndarray:
    """Torque (body frame) from thrust at the pivot (0, 0, -lever_arm) along thrust_direction(dx, dy)."""
    raise NotImplementedError


def angular_acceleration(thrust: float, lever_arm: float, delta: float, inertia: float) -> float:
    """Magnitude of the angular acceleration from a fixed gimbal angle delta about one axis."""
    raise NotImplementedError


def lag_step(x: float, command: float, tau: float, dt: float) -> float:
    """One exact step of a first-order lag x' = (command - x) / tau with the command held for dt."""
    raise NotImplementedError


def rate_limited_lag_step(x: float, command: float, tau: float, rate_limit: float, dt: float) -> float:
    """lag_step, then limit the change to rate_limit * dt."""
    raise NotImplementedError


def terminal_velocity(mass: float, rho: float, cd_area: float) -> float:
    """Speed at which quadratic drag 0.5 rho CdA v^2 balances the weight."""
    raise NotImplementedError


def inertia_of_points(masses: np.ndarray, points: np.ndarray, axis: int) -> float:
    """Moment of inertia of point masses about the axis (0 = x, 1 = y, 2 = z) through their centre of mass."""
    raise NotImplementedError
