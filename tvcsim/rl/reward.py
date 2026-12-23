"""Reward for the PPO policy. The whole reward is in this file.

The reward is computed from the true simulator state (the policy never sees it; it sees estimates).
That is allowed: the reward only shapes training, and scoring always uses docs/evaluation.md.

Per control step (dt = 0.01 s):

    r = dt * (1 - cost)
    cost = 1.0 min(|position error|, 2 m)        track the reference, which carries the descent
         + 0.3 min(|velocity error|, 2 m/s)      damp the approach
         + 2.0 min(tilt^2, 0.3 rad^2)            stay upright; 30 deg alone costs 0.55
         + 0.05 min(|lateral body rate|^2, 4)    no wobble
         + 0.1 |action change|^2                 no chatter (action is in [-1, 1] per axis, so <= 1.2)

The 1 is a survival bonus. Every term is capped, so the cost of one second is at most
MAX_COST_RATE = 4.6 and a whole episode (14 s) can lose at most (4.6 - 1) * 14 = 50.4. The costs are
linear (not squared) in the errors, so far from the reference the pull back stays as strong as near it.

At the end of the episode (one of these, once):

    good landing (every touchdown limit met)    +10 - 2 vz - 2 vh - 2 landing error
    touchdown that breaks a limit                -5 - 2 vz - 2 vh - 2 landing error
    no touchdown by 14 s                        -20
    ground contact during the 5 s hold          -75
    tilt over 30 deg (training stops there)     -75
    more than 3 m from the reference (training stops there)   -75

Ways a policy could cheat this, and what stops each (tests/test_reward.py checks them):

1. Hover forever to collect the survival bonus. The reference goes down, so the position cost grows
   by 0.25 per second of lag, and hovering to 14 s ends with -20 instead of +10.
2. Never land, because a landing that breaks a limit scores worse than hovering on. A timeout (-20)
   is worse than any touchdown below 3 m/s (about -12 at worst), so trying to land always pays.
3. Crash on purpose when costs are high. A crash costs 75, more than the worst possible remaining
   cost (50.4) plus the timeout penalty (20), so surviving is always worth more.
4. Drop to the ground fast to end the episode. In the hold that is -75; during descent a hard
   touchdown gets -5 instead of +10.
5. Bang-bang the gimbal (it is free in the tracking cost). The action-change cost charges for it.
6. Lag behind the descent to stretch the survival bonus. Lagging by e m earns at most (1 - e) per
   extra second and costs e per second all the way down. Left in on purpose; the test bounds what it
   can gain.

What did not work (both pilot runs: domain randomisation, seed 0; logged in docs/learn/phase-3.md):

- The first version clipped each step at zero, r = dt * max(0, 1 - cost), with
uncapped costs and a crash penalty of 10. It learned within 2 M steps to stay
  upright and survive to 14 s, but drifted 6 to 11 m away: beyond about 1 m of error every step was
  worth exactly zero, so nothing pulled it back.
- Capped linear costs alone (this file without the 3 m stop): same result by 2.3 M steps, drifting
  30 to 40 m. Beyond the 2 m cap the position cost is flat again. The 3 m stop makes leaving the
  area as bad as crashing, wherever the policy is.
- The 3 m stop with a timeout penalty of -5 (and crashes at -60): the policy learned to hold and
  descend, but by 6 M steps it landed in under 1 % of training episodes and episodes were getting
  longer. A touchdown that broke a limit scored below -5, so once soft landings were hard to find,
  hovering to the 14 s limit was the better bet (cheat 2). Timeout is now -20.
"""

from __future__ import annotations

import numpy as np

W_POS, W_VEL, W_TILT, W_RATE, W_DACTION = 1.0, 0.3, 2.0, 0.05, 0.1
CAP_POS, CAP_VEL, CAP_TILT2, CAP_RATE2 = 2.0, 2.0, 0.3, 4.0
MAX_COST_RATE = W_POS * CAP_POS + W_VEL * CAP_VEL + W_TILT * CAP_TILT2 + W_RATE * CAP_RATE2 + W_DACTION * 12.0
LANDING_BONUS, BAD_LANDING, TIMEOUT, HOLD_CONTACT, CRASH = 10.0, -5.0, -20.0, -75.0, -75.0
W_TOUCHDOWN = 2.0
TRAIN_TILT_LIMIT = np.radians(30.0)
TRAIN_POS_LIMIT = 3.0  # m; no held-out success in Phase 2 strayed this far (push: PID median error 1.5 m)

OUTCOMES = ("landed", "bad_landing", "hold_contact", "crash", "out_of_bounds", "timeout")


def step_cost(
    pos_err: np.ndarray, vel_err: np.ndarray, tilt: float, rate_xy: np.ndarray, d_action: np.ndarray
) -> float:
    return float(
        W_POS * min(float(np.linalg.norm(pos_err)), CAP_POS)
        + W_VEL * min(float(np.linalg.norm(vel_err)), CAP_VEL)
        + W_TILT * min(tilt**2, CAP_TILT2)
        + W_RATE * min(float(np.dot(rate_xy, rate_xy)), CAP_RATE2)
        + W_DACTION * float(np.dot(d_action, d_action))
    )


def step_reward(
    pos_err: np.ndarray, vel_err: np.ndarray, tilt: float, rate_xy: np.ndarray, d_action: np.ndarray, dt: float
) -> float:
    return dt * (1.0 - step_cost(pos_err, vel_err, tilt, rate_xy, d_action))


def terminal_reward(outcome: str, vz: float = 0.0, vh: float = 0.0, landing_error: float = 0.0) -> float:
    if outcome not in OUTCOMES:
        raise ValueError(outcome)
    touchdown = W_TOUCHDOWN * (abs(vz) + vh + landing_error)
    return {
        "landed": LANDING_BONUS - touchdown,
        "bad_landing": BAD_LANDING - touchdown,
        "hold_contact": HOLD_CONTACT,
        "crash": CRASH,
        "out_of_bounds": CRASH,
        "timeout": TIMEOUT,
    }[outcome]
