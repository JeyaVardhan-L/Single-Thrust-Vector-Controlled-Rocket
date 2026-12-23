"""Checks for exercises/phase_3/rl.py against tvcsim/rl."""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).parent))
import rl as ex  # noqa: E402

from tvcsim.episode import Flight  # noqa: E402
from tvcsim.rl import env as ref_env  # noqa: E402
from tvcsim.rl import reward as ref  # noqa: E402
from tvcsim.scenarios import sample  # noqa: E402
from tvcsim.vehicle import load_vehicle  # noqa: E402

V = load_vehicle()
RNG = np.random.default_rng(0)


def test_step_reward_matches():
    for _ in range(200):
        args = (RNG.normal(0, 1, 3), RNG.normal(0, 1, 3), RNG.uniform(0, 1), RNG.normal(0, 2, 2), RNG.normal(0, 1, 3))
        assert ex.step_reward(*args, 0.01) == pytest.approx(ref.step_reward(*args, 0.01))


def test_terminal_reward_matches():
    for o in ref.OUTCOMES:
        assert ex.terminal_reward(o, 0.3, 0.1, 0.2) == pytest.approx(ref.terminal_reward(o, 0.3, 0.1, 0.2))
    with pytest.raises(ValueError):
        ex.terminal_reward("flew away")


def test_action_mapping_matches():
    for _ in range(100):
        a = RNG.uniform(-1.5, 1.5, 3)
        g, t = ex.action_to_command(a, V.gimbal_limit, V.hover_thrust, V.thrust_max)
        g2, t2 = ref_env.action_to_command(a, V)
        assert np.allclose(g, g2) and t == pytest.approx(t2)


def test_heading_frame():
    e = ex.heading_frame_error(np.array([1.0, 0.0, 2.0]), np.zeros(3), np.pi / 2)
    assert np.allclose(e, [0.0, -1.0, 2.0])


@pytest.mark.parametrize("action", [np.zeros(3), np.array([1.0, 0.0, 0.0]), np.array([0.0, 0.0, -1.0])])
def test_env_step_matches_reference_env(action):
    env = ref_env.TvcEnv(("nominal",))
    env.reset(seed=0, options={"scenario": "nominal", "case_seed": 5})
    flight = Flight(sample("nominal", 5, V), V)
    total_ref = total_ex = 0.0
    for _ in range(1500):
        est, rf = flight.observe()
        r, term, outcome = ex.env_step(flight, action, est, rf, V)
        env.obs_builder.prev_action = action.copy()  # d_action = 0 in the reference too
        _, r2, term2, _, info = env.step(action)
        total_ex, total_ref = total_ex + r, total_ref + r2
        assert term == term2
        if term:
            assert outcome == info["outcome"]
            break
    assert total_ex == pytest.approx(total_ref)
