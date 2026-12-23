"""Reward for the PPO policy. The whole reward is in this file.

The reward is computed from the true simulator state (the policy never sees it; it sees estimates).
That is allowed: the reward only shapes training, and scoring always uses docs/evaluation.md.

Per control step (dt = 0.01 s):

    r = dt * max(0, 1 - cost)
    cost = 1.0 |position error| (m)          track the reference, which carries the descent
         + 0.3 |velocity error| (m/s)        damp the approach
         + 2.0 tilt^2 (rad^2)                stay upright; 30 deg alone costs 0.55
         + 0.05 |lateral body rate|^2        no wobble
         + 0.1 |action change|^2             no chatter (action is in [-1, 1] per axis)

The 1 is a survival bonus. Clipping each step at zero means a surviving step is never worth less
than nothing, so ending the episode early is never a way to stop paying costs.

At the end of the episode (one of these, once):

    good landing (every touchdown limit met)    +10 - 2 vz - 2 vh - 2 landing error
    touchdown that breaks a limit                -5 - 2 vz - 2 vh - 2 landing error
    ground contact during the 5 s hold          -10
    tilt over 30 deg (training stops there)     -10
    no touchdown by 14 s                         -5

Ways a policy could cheat this, and what stops each (tests/test_reward.py checks them):

1. Hover forever to collect the survival bonus. The reference goes down, so the position cost grows
   by 0.25 per second of lag, and hovering to 14 s ends with -5 instead of +10.
2. Crash on purpose when costs are high. A surviving step is worth >= 0 and a crash costs -10.
3. Drop to the ground fast to end the episode. In the hold that is -10; during descent a hard
   touchdown gets -5 instead of +10.
4. Bang-bang the gimbal (it is free in the tracking cost). The action-change cost charges for it.
5. Lag behind the descent to stretch the survival bonus. Lagging by e m earns at most (1 - e) per
   extra second and costs e per second all the way down; it cannot break a success limit unless it
   reaches 14 s, which is cheat 1. Left in on purpose; the test bounds what it can gain.
"""

from __future__ import annotations

import numpy as np

W_POS, W_VEL, W_TILT, W_RATE, W_DACTION = 1.0, 0.3, 2.0, 0.05, 0.1
LANDING_BONUS, BAD_LANDING, HOLD_CONTACT, CRASH, TIMEOUT = 10.0, -5.0, -10.0, -10.0, -5.0
W_TOUCHDOWN = 2.0
TRAIN_TILT_LIMIT = np.radians(30.0)

OUTCOMES = ("landed", "bad_landing", "hold_contact", "crash", "timeout")


def step_cost(
    pos_err: np.ndarray, vel_err: np.ndarray, tilt: float, rate_xy: np.ndarray, d_action: np.ndarray
) -> float:
    return float(
        W_POS * np.linalg.norm(pos_err)
        + W_VEL * np.linalg.norm(vel_err)
        + W_TILT * tilt**2
        + W_RATE * float(np.dot(rate_xy, rate_xy))
        + W_DACTION * float(np.dot(d_action, d_action))
    )


def step_reward(
    pos_err: np.ndarray, vel_err: np.ndarray, tilt: float, rate_xy: np.ndarray, d_action: np.ndarray, dt: float
) -> float:
    return dt * max(0.0, 1.0 - step_cost(pos_err, vel_err, tilt, rate_xy, d_action))


def terminal_reward(outcome: str, vz: float = 0.0, vh: float = 0.0, landing_error: float = 0.0) -> float:
    if outcome not in OUTCOMES:
        raise ValueError(outcome)
    touchdown = W_TOUCHDOWN * (abs(vz) + vh + landing_error)
    return {
        "landed": LANDING_BONUS - touchdown,
        "bad_landing": BAD_LANDING - touchdown,
        "hold_contact": HOLD_CONTACT,
        "crash": CRASH,
        "timeout": TIMEOUT,
    }[outcome]
