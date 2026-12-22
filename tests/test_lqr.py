"""LQR model checks: the linearisation matches the simulator, the model is controllable, and the
closed loop on the linear model is stable."""

from __future__ import annotations

import numpy as np

from tvcsim.control.lqr import NX, Lqr, controllability_rank, discretize, linear_model, uncontrollable_modes
from tvcsim.linearize import analytic_discrete, numerical_jacobians, relative_error
from tvcsim.vehicle import load_vehicle

V = load_vehicle()


def test_linearisation_matches_simulator():
    # Central differences of the full nonlinear simulator over one 10 ms control period.
    # Tolerance 1e-3 of the largest entry: the remaining error comes from the simulator holding
    # forces constant over each 1 ms physics step, which is below 0.02 % here.
    dt = 1.0 / V.control_rate
    an_a, an_b = analytic_discrete(V, dt)
    nu_a, nu_b = numerical_jacobians(V, dt)
    assert relative_error(nu_a, an_a) < 1e-3
    assert relative_error(nu_b, an_b) < 1e-3
    # Every entry that matters (above 1 % of the largest in its matrix) agrees within 2 %.
    for nu, an in [(nu_a, an_a), (nu_b, an_b)]:
        big = np.abs(an) > 0.01 * np.abs(an).max()
        np.testing.assert_allclose(nu[big], an[big], rtol=2e-2)


def test_model_is_controllable():
    a, b = linear_model(V)
    assert controllability_rank(a, b) == NX
    assert uncontrollable_modes(a, b) == []


def test_closed_loop_is_stable_on_the_linear_model():
    a, b = linear_model(V)
    ad, bd = discretize(a, b, 1.0 / V.control_rate)
    k = Lqr(V).k
    eig = np.linalg.eigvals(ad - bd @ k)
    assert np.max(np.abs(eig)) < 1.0
