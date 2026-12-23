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


def test_surviving_step_is_never_negative():
    rng = np.random.default_rng(0)
    for _ in range(1000):
        r = rw.step_reward(
            rng.normal(0, 5, 3),
            rng.normal(0, 5, 3),
            rng.uniform(0, 1.5),
            rng.normal(0, 5, 2),
            rng.uniform(-2, 2, 3),
            DT,
        )
        assert r >= 0.0


def test_cheat_hover_forever_loses_to_landing():
    land = _track(_lagged(0.0), _landing_time()) + rw.terminal_reward("landed", DESCENT_RATE, 0.0, 0.0)
    hover = _track(lambda t: 1.0, T_MAX) + rw.terminal_reward("timeout")
    assert land > hover + 5.0, (land, hover)


def test_cheat_crash_never_pays():
    # Whatever was collected so far is kept, and every later surviving step adds >= 0, so ending the
    # episode by crashing must cost more than every other way of ending it after a long flight.
    assert rw.terminal_reward("crash") <= rw.terminal_reward("timeout")
    assert rw.terminal_reward("crash") < rw.terminal_reward("bad_landing", 0.7, 0.0, 0.0)
    assert rw.terminal_reward("crash") < 0.0


def test_cheat_dropping_to_the_ground_loses():
    # Touching down during the hold is as bad as a crash.
    assert rw.terminal_reward("hold_contact") == rw.terminal_reward("crash")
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
