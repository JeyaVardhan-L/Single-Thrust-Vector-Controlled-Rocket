"""Cascaded PID: output limits, anti-windup, sign of each loop, and closed-loop recovery."""

from __future__ import annotations

import numpy as np

from tvcsim.control.base import Reference
from tvcsim.control.pid import CascadedPid
from tvcsim.episode import run_episode
from tvcsim.estimator import Estimate, tilt_quat
from tvcsim.scenarios import sample
from tvcsim.vehicle import load_vehicle

V = load_vehicle()
REF = Reference(np.array([0.0, 0.0, 1.0]), np.zeros(3))


def _est(pos=(0, 0, 1.0), vel=(0, 0, 0), tilt=(0, 0), rate=(0, 0, 0)) -> Estimate:
    return Estimate(np.array(pos, float), np.array(vel, float), tilt_quat(np.array(tilt, float)), np.array(rate, float))


def test_outputs_respect_limits():
    c = CascadedPid(V)
    for est in [_est(pos=(5, -5, -3)), _est(tilt=(0.5, -0.5)), _est(rate=(20, -20, 0)), _est(vel=(0, 0, -50))]:
        c.reset()
        cmd = c.act(est, REF)
        assert np.all(np.abs(cmd.gimbal) <= V.gimbal_limit + 1e-12)
        assert 0.0 <= cmd.thrust <= V.thrust_max


def test_integrators_do_not_wind_up_while_saturated():
    # Hold a large constant error that saturates the gimbal for 10 s; the rate integrator must not
    # grow in the saturating direction, so the output comes off the limit as soon as the error does.
    c = CascadedPid(V)
    stuck = _est(tilt=(0.0, 0.4))
    for _ in range(1000):
        c.act(stuck, REF)
    assert np.all(np.abs(c.s.rate_i) < 0.5 * c.g.rate_i_max)
    cmd = c.act(_est(), REF)
    assert np.all(np.abs(cmd.gimbal) < V.gimbal_limit)
    # Altitude far below the reference saturates the thrust; its integrator stays clamped.
    c.reset()
    for _ in range(1000):
        c.act(_est(pos=(0, 0, -20)), REF)
    assert abs(c.s.alt_i) <= c.g.alt_i_max


def test_loop_signs():
    c = CascadedPid(V)
    # Nose tilted toward +x (positive about y): the gimbal must make a negative torque about y,
    # which is a positive gimbal angle about y (docs/conventions.md).
    assert c.act(_est(tilt=(0.0, 0.05)), REF).gimbal[1] > 0
    c.reset()
    assert c.act(_est(tilt=(0.05, 0.0)), REF).gimbal[0] > 0
    # Below the reference: more thrust than hover.
    c.reset()
    assert c.act(_est(pos=(0, 0, 0.8)), REF).thrust > V.hover_thrust


def test_recovers_from_initial_tilt_in_closed_loop():
    case = sample("initial_tilt", 0, V)
    r = run_episode(CascadedPid(V), case, V)
    assert r.success, r.failure
