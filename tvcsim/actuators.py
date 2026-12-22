"""Actuator models: servo-driven gimbal and brushless thrust.

Both are first-order lags discretised exactly for a held command, so the response does not
depend on the physics timestep. The gimbal adds a slew-rate limit and a position limit.
"""

from __future__ import annotations

import math

import numpy as np


class Gimbal:
    """Two-axis gimbal: first-order lag, then rate limit, then position limit."""

    def __init__(self, time_constant: float, rate_limit: float, limit: float, offset=(0.0, 0.0)):
        self.tau = time_constant
        self.rate_limit = rate_limit
        self.limit = limit
        # Fixed trim error of the mechanism (rad), e.g. from servo centring. Added after the limits.
        self.offset = np.asarray(offset, dtype=float)
        self.angle = np.zeros(2)

    def reset(self, angle=(0.0, 0.0)) -> None:
        self.angle = np.asarray(angle, dtype=float).copy()

    def step(self, command: np.ndarray, dt: float) -> np.ndarray:
        cmd = np.clip(np.asarray(command, dtype=float), -self.limit, self.limit)
        alpha = 1.0 - math.exp(-dt / self.tau)
        change = alpha * (cmd - self.angle)
        max_change = self.rate_limit * dt
        self.angle = np.clip(self.angle + np.clip(change, -max_change, max_change), -self.limit, self.limit)
        return self.angle + self.offset


class Thrust:
    """Total thrust and differential thrust of the coaxial pair, each a first-order lag.

    The pair is two motors with thrust T/2 +- dT/2. Each motor is limited to [0, T_max/2], so the
    differential available shrinks near zero and full throttle.
    """

    def __init__(self, time_constant: float, thrust_max: float):
        self.tau = time_constant
        self.thrust_max = thrust_max
        self.total = 0.0
        self.diff = 0.0

    def reset(self, total: float = 0.0) -> None:
        self.total = float(total)
        self.diff = 0.0

    def clip_command(self, total: float, diff: float) -> tuple[float, float]:
        total = min(max(total, 0.0), self.thrust_max)
        headroom = min(total, self.thrust_max - total)
        return total, min(max(diff, -headroom), headroom)

    def step(self, total_cmd: float, diff_cmd: float, dt: float) -> tuple[float, float]:
        total_cmd, diff_cmd = self.clip_command(total_cmd, diff_cmd)
        alpha = 1.0 - math.exp(-dt / self.tau)
        self.total += alpha * (total_cmd - self.total)
        self.diff += alpha * (diff_cmd - self.diff)
        return self.total, self.diff
