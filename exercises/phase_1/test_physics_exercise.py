"""Checks for exercises/phase_1/physics.py against the simulator."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parent))
import physics as ex  # noqa: E402

from tvcsim.actuators import Gimbal  # noqa: E402
from tvcsim.sim import RocketSim, thrust_direction  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

V = load_vehicle()


def test_free_fall():
    sim = RocketSim(V, drag=False)
    sim.reset(pos=(0, 0, 50.0))
    sim.step((0, 0), 0.0, duration=1.3)
    assert ex.free_fall_height(50.0, 1.3) == pytest.approx(sim.pos[2], abs=1e-5)


def test_hover_thrust():
    assert ex.hover_thrust(V.mass) == pytest.approx(V.hover_thrust)


@pytest.mark.parametrize("d", [(0.1, 0.0), (0.0, -0.07), (0.05, 0.08)])
def test_thrust_direction(d):
    np.testing.assert_allclose(ex.thrust_direction(*d), thrust_direction(np.array(d)), atol=1e-12)


def test_torque_sign_and_size():
    t = ex.torque_about_com(10.0, 0.088, 0.0, 0.05)
    assert t[1] == pytest.approx(-10.0 * 0.088 * math.sin(0.05), rel=1e-9)
    t = ex.torque_about_com(10.0, 0.088, 0.05, 0.0)
    assert t[0] == pytest.approx(-10.0 * 0.088 * math.sin(0.05), rel=1e-9)


def test_angular_acceleration_matches_sim():
    d = math.radians(2.0)
    sim = RocketSim(V, drag=False)
    sim.reset(pos=(0, 0, 50.0), thrust=V.hover_thrust, gimbal=(0.0, d))
    sim.step((0.0, d), V.hover_thrust, duration=0.01)
    alpha = ex.angular_acceleration(V.hover_thrust, V.lever_arm, d, V.inertia_lateral)
    assert alpha == pytest.approx(abs(sim.angvel_body[1]) / 0.01, rel=5e-3)


def test_lag_and_rate_limit_match_gimbal():
    g = Gimbal(0.03, 6.54, 1.0)
    x = 0.0
    for cmd in [0.05, 0.05, 0.3, 0.3, -0.2]:
        ref = g.step(np.array([cmd, 0.0]), 0.002)[0]
        x = ex.rate_limited_lag_step(x, cmd, 0.03, 6.54, 0.002)
        assert x == pytest.approx(ref, abs=1e-12)
    assert ex.lag_step(0.0, 1.0, 0.03, 0.03) == pytest.approx(1 - math.exp(-1))


def test_terminal_velocity():
    assert ex.terminal_velocity(1.0, 1.2, 0.03) == pytest.approx(math.sqrt(2 * 9.81 / (1.2 * 0.03)))


def test_inertia_of_points():
    m = np.array([1.0, 1.0])
    p = np.array([[0.0, 0.0, 1.0], [0.0, 0.0, -1.0]])
    assert ex.inertia_of_points(m, p, 0) == pytest.approx(2.0)
    assert ex.inertia_of_points(m, p, 2) == pytest.approx(0.0)
    p2 = p + np.array([0.0, 0.0, 5.0])  # shifting both points must not change it
    assert ex.inertia_of_points(m, p2, 0) == pytest.approx(2.0)
