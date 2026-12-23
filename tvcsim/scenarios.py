"""Benchmark scenarios. Each one samples a random case from a seed, so a (scenario, seed) pair is
the same physical situation for every controller.

Ranges are set from physical reasoning before any controller was evaluated on held-out seeds
(docs/evaluation.md). The vehicle is electric, so mass is constant within an episode; it varies
between episodes in the `mass_error` scenario. Controllers always use the nominal vehicle.
"""

from __future__ import annotations

import zlib
from dataclasses import dataclass, field

import numpy as np

from tvcsim.vehicle import Vehicle

SCENARIOS = (
    "nominal",
    "initial_tilt",
    "push",
    "wind",
    "sensor_noise",
    "slow_servo",
    "mass_error",
)


@dataclass
class Case:
    scenario: str
    seed: int
    vehicle: Vehicle  # the true vehicle for this episode
    tilt0: np.ndarray  # initial tilt about body x, y (rad)
    rate0: np.ndarray  # initial body rate (rad/s)
    vel0: np.ndarray  # initial velocity (m/s)
    gimbal_offset: np.ndarray  # trim error (rad)
    wind_steady: np.ndarray = field(default_factory=lambda: np.zeros(3))
    gust_std: float = 0.0
    push_force: np.ndarray = field(default_factory=lambda: np.zeros(3))  # world N, at the top of the stack
    push_time: float = 1.5
    push_duration: float = 0.1
    noise_scale: float = 1.0
    bias_scale: float = 1.0


def _rng(scenario: str, seed: int) -> np.random.Generator:
    return np.random.default_rng([zlib.crc32(scenario.encode()), seed])


def _unit_horizontal(rng: np.random.Generator) -> np.ndarray:
    a = rng.uniform(0, 2 * np.pi)
    return np.array([np.cos(a), np.sin(a), 0.0])


def _tilt(rng: np.random.Generator, lo: float, hi: float) -> np.ndarray:
    mag = np.radians(rng.uniform(lo, hi))
    a = rng.uniform(0, 2 * np.pi)
    return mag * np.array([np.cos(a), np.sin(a)])


def sample(scenario: str, seed: int, nominal: Vehicle) -> Case:
    if scenario not in SCENARIOS:
        raise ValueError(f"unknown scenario {scenario}")
    rng = _rng(scenario, seed)
    # Every scenario starts from a slightly imperfect hover and a small gimbal trim error.
    case = Case(
        scenario=scenario,
        seed=seed,
        vehicle=nominal,
        tilt0=_tilt(rng, 0.0, 2.0),
        rate0=rng.uniform(-0.1, 0.1, 3),
        vel0=rng.uniform(-0.1, 0.1, 3),
        gimbal_offset=np.radians(rng.uniform(-0.3, 0.3, 2)),
    )
    if scenario == "initial_tilt":
        # Released at a large tilt, e.g. after a hard gust or a bad hand launch.
        case.tilt0 = _tilt(rng, 10.0, 30.0)
        case.rate0 = rng.uniform(-0.5, 0.5, 3)
    elif scenario == "push":
        # A flick at the top of the stack (0.3 m above the CoM): 0.5 to 3 N for 0.1 s, which starts the
        # vehicle turning at 0.7 to 4.3 rad/s. At hover the gimbal can brake at about 5 rad/s^2, so the
        # upper part of the range cannot be stopped within 30 deg at hover thrust.
        case.push_force = rng.uniform(0.5, 3.0) * _unit_horizontal(rng)
    elif scenario == "wind":
        # Steady 1 to 6 m/s from a random direction plus gusts (std 0.5 to 1.5 m/s, 1 s correlation).
        case.wind_steady = rng.uniform(1.0, 6.0) * _unit_horizontal(rng)
        case.gust_std = rng.uniform(0.5, 1.5)
    elif scenario == "sensor_noise":
        # 3 to 10 times the datasheet noise (vibration from the props), bias up to 3 times the datasheet.
        case.noise_scale = rng.uniform(3.0, 10.0)
        case.bias_scale = rng.uniform(1.0, 3.0)
    elif scenario == "slow_servo":
        # A weaker or worn servo: 2 to 5 times the time constant, 25 to 60 % of the rate limit.
        case.vehicle = nominal.with_changes(
            gimbal_time_constant=nominal.gimbal_time_constant * rng.uniform(2.0, 5.0),
            gimbal_rate_limit=nominal.gimbal_rate_limit * rng.uniform(0.25, 0.6),
        )
    elif scenario == "mass_error":
        # Payload or battery swap: mass +-20 %, CoM height +-20 mm, inertia +-25 %.
        dz = rng.uniform(-0.02, 0.02)
        case.vehicle = nominal.with_changes(
            mass=nominal.mass * rng.uniform(0.8, 1.2),
            com_height=nominal.com_height + dz,
            inertia_lateral=nominal.inertia_lateral * rng.uniform(0.75, 1.25),
        )
    return case
