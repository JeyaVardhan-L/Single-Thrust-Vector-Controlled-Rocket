"""Interface shared by every controller in the benchmark.

A controller sees only the estimator's output and the reference, at the fixed control rate, and
returns gimbal angle commands and a total thrust command. Roll (differential thrust) is handled by
the shared roll damper in tvcsim.episode, identical for every controller.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

import numpy as np

from tvcsim.estimator import Estimate


@dataclass
class Reference:
    pos: np.ndarray  # desired CoM position, world, m
    vel: np.ndarray  # desired velocity (feed-forward), world, m/s


@dataclass
class Command:
    gimbal: np.ndarray  # (dx, dy) rad
    thrust: float  # N


class Controller(Protocol):
    name: str

    def reset(self) -> None: ...

    def act(self, est: Estimate, ref: Reference) -> Command: ...
