"""Checks for exercises/phase_2/control.py against the reference implementations."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest
from scipy.linalg import expm, solve_discrete_are

sys.path.insert(0, str(Path(__file__).parent))
import control as ex  # noqa: E402

from tvcsim.control import lqr as ref_lqr  # noqa: E402
from tvcsim.vehicle import GRAVITY, load_vehicle  # noqa: E402

V = load_vehicle()


def test_pid_output_and_limits():
    p = ex.Pid(2.0, 1.0, 0.5, out_max=1.0, i_max=0.3)
    assert p.update(0.1, 0.2, 0.01) == pytest.approx(2.0 * 0.1 + 1.0 * 0.1 * 0.01 - 0.5 * 0.2)
    assert p.update(10.0, 0.0, 0.01) == pytest.approx(1.0)


def test_pid_anti_windup():
    p = ex.Pid(2.0, 1.0, 0.0, out_max=1.0, i_max=0.3)
    for _ in range(1000):
        p.update(5.0, 0.0, 0.01)  # saturated the whole time
    # The integrator did not grow while saturated, so a small error gives a small output at once.
    assert abs(p.update(0.01, 0.0, 0.01)) < 0.1


def test_gimbal_sign_and_size():
    d = ex.gimbal_for_angular_acceleration(2.0, V.inertia_lateral, V.hover_thrust, V.lever_arm)
    assert d == pytest.approx(-2.0 * V.inertia_lateral / (V.hover_thrust * V.lever_arm))


def test_single_axis_model_matches_full_model():
    a, b = ex.single_axis_model(V.mass, V.lever_arm, V.inertia_lateral, V.gimbal_time_constant)
    af, bf = ref_lqr.linear_model(V)
    idx = [0, 3, 7, 9, 11]  # x, vx, theta_y, omega_y, delta_y in the full model
    np.testing.assert_allclose(a, af[np.ix_(idx, idx)], atol=1e-12)
    np.testing.assert_allclose(b[:, 0], bf[idx, 1], atol=1e-12)
    assert a[1, 2] == pytest.approx(GRAVITY)


def test_zoh_and_controllability():
    a, b = ex.single_axis_model(V.mass, V.lever_arm, V.inertia_lateral, V.gimbal_time_constant)
    ad, bd = ex.zoh(a, b, 0.01)
    m = np.zeros((6, 6))
    m[:5, :5], m[:5, 5:] = a, b
    e = expm(m * 0.01)
    np.testing.assert_allclose(ad, e[:5, :5], atol=1e-12)
    np.testing.assert_allclose(bd, e[:5, 5:], atol=1e-12)
    c = ex.controllability_matrix(a, b)
    assert c.shape == (5, 5)
    assert np.linalg.matrix_rank(c) == 5


def test_dlqr_matches_scipy():
    a, b = ex.single_axis_model(V.mass, V.lever_arm, V.inertia_lateral, V.gimbal_time_constant)
    ad, bd = ex.zoh(a, b, 0.01)
    q = np.diag([1 / 0.3**2, 1.0, 1 / 0.17**2, 1 / 1.5**2, 1 / 0.11**2])
    r = np.array([[1 / 0.11**2]])
    p = solve_discrete_are(ad, bd, q, r)
    k_ref = np.linalg.solve(r + bd.T @ p @ bd, bd.T @ p @ ad)
    np.testing.assert_allclose(ex.dlqr(ad, bd, q, r), k_ref, rtol=1e-6)
