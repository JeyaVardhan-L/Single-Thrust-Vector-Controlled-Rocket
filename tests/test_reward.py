"""The reward cannot be gamed in the ways listed in tvcsim/rl/reward.py.

Each test builds the reward a policy would collect from a hand-made trajectory, so it checks the
reward's incentives without training anything.
"""

import numpy as np

from tvcsim.episode import DESCENT_RATE, HOLD_END, T_MAX, reference
from tvcsim.rl import reward as rw
from tvcsim.vehicle import load_vehicle

DT = 0.01
V = load_vehicle()
Z0 = np.zeros(3)


def _track(z_of_t, t_end: float) -> float:
    """Return collected by a vehicle that is upright, still in x, y, and at height z_of_t(t)."""
    total, prev_z = 0.0, z_of_t(0.0)
    for k in range(int(round(t_end / DT))):
        t = (k + 1) * DT
        ref = reference(t, V.com_height)
        z = z_of_t(t)
        vz = (z - prev_z) / DT
        prev_z = z
        total += rw.step_reward(ref.pos - [0, 0, z], ref.vel - [0, 0, vz], 0.0, np.zeros(2), np.zeros(3), DT)
    return total


def _landing_time(lag: float = 0.0) -> float:
    return HOLD_END + lag + (1.0 - V.com_height) / DESCENT_RATE


def _lagged(lag: float):
    def z(t: float) -> float:
        return reference(max(0.0, t - lag), V.com_height).pos[2]

    return z


def test_step_cost_is_bounded():
    rng = np.random.default_rng(0)
    for _ in range(1000):
        c = rw.step_cost(
            rng.normal(0, 50, 3), rng.normal(0, 50, 3), rng.uniform(0, 3), rng.normal(0, 50, 2), rng.uniform(-2, 2, 3)
        )
        assert 0.0 <= c <= rw.MAX_COST_RATE


def test_far_away_still_pays_to_come_back():
    # The failure of the first reward: beyond ~1 m every step was worth zero. Now 1.5 m beats 1.8 m.
    near = rw.step_reward(np.array([1.5, 0, 0]), Z0, 0.0, np.zeros(2), np.zeros(3), DT)
    far = rw.step_reward(np.array([1.8, 0, 0]), Z0, 0.0, np.zeros(2), np.zeros(3), DT)
    assert near > far


def test_cheat_hover_forever_loses_to_landing():
    land = _track(_lagged(0.0), _landing_time()) + rw.terminal_reward("landed", DESCENT_RATE, 0.0, 0.0)
    hover = _track(lambda t: 1.0, T_MAX) + rw.terminal_reward("timeout")
    assert land > hover + 5.0, (land, hover)


def test_cheat_crash_never_pays():
    # Crashing now must be worse than the worst way to carry on without crashing: maximum cost for the
    # rest of the longest possible episode, then the timeout penalty.
    worst_rest = -(rw.MAX_COST_RATE - 1.0) * T_MAX
    assert rw.terminal_reward("crash") < worst_rest + rw.terminal_reward("timeout")
    assert rw.terminal_reward("hold_contact") == rw.terminal_reward("crash")


def test_cheat_dropping_to_the_ground_loses():
    # A hard touchdown halfway down loses to finishing the descent and landing softly.
    t_half = HOLD_END + 0.5 * (1.0 - V.com_height) / DESCENT_RATE
    drop = _track(_lagged(0.0), t_half) + rw.terminal_reward("bad_landing", 2.0, 0.0, 0.0)
    land = _track(_lagged(0.0), _landing_time()) + rw.terminal_reward("landed", DESCENT_RATE, 0.0, 0.0)
    assert land > drop + 10.0, (land, drop)


def test_cheat_gimbal_chatter_is_charged():
    smooth = rw.step_reward(Z0, Z0, 0.0, np.zeros(2), np.zeros(3), DT)
    chatter = rw.step_reward(Z0, Z0, 0.0, np.zeros(2), np.array([2.0, 2.0, 0.0]), DT)
    assert chatter < 0.3 * smooth


def test_cheat_lagging_the_descent_gains_little():
    base = _track(_lagged(0.0), _landing_time()) + rw.terminal_reward("landed", DESCENT_RATE, 0.0, 0.0)
    gains = []
    for lag in (0.25, 0.5, 1.0, 2.0, 3.0):
        r = _track(_lagged(lag), _landing_time(lag)) + rw.terminal_reward("landed", DESCENT_RATE, 0.0, 0.0)
        gains.append(r - base)
    # Bounded at a few percent of the landing bonus: not worth giving up tracking for.
    assert max(gains) < 0.05 * rw.LANDING_BONUS, gains


def test_leaving_the_area_is_as_bad_as_crashing():
    assert rw.terminal_reward("out_of_bounds") == rw.terminal_reward("crash")


def test_cheat_never_landing_loses_to_any_plausible_landing():
    # A policy that cannot land softly must still prefer touching down to hovering until 14 s.
    for vz, vh, err in [(0.6, 0.4, 0.5), (1.5, 1.0, 1.0), (2.0, 1.0, 0.5)]:
        assert rw.terminal_reward("bad_landing", vz, vh, err) > rw.terminal_reward("timeout")
