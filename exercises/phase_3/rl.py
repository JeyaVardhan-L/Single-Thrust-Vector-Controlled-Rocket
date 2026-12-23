"""Phase 3 exercises: the reward and the environment step.

Fill in each function, then run `uv run pytest exercises/phase_3`. The reasoning behind every
term is in tvcsim/rl/reward.py and docs/learn/phase-3.md; do not copy from tvcsim/rl.
"""

from __future__ import annotations

import numpy as np

W_POS, W_VEL, W_TILT, W_RATE, W_DACTION = 1.0, 0.3, 2.0, 0.05, 0.1
CAP_POS, CAP_VEL, CAP_TILT2, CAP_RATE2 = 2.0, 2.0, 0.3, 4.0


def step_reward(
    pos_err: np.ndarray, vel_err: np.ndarray, tilt: float, rate_xy: np.ndarray, d_action: np.ndarray, dt: float
) -> float:
    """dt * (1 - cost), cost = W_POS min(|pos_err|, CAP_POS) + W_VEL min(|vel_err|, CAP_VEL)
    + W_TILT min(tilt^2, CAP_TILT2) + W_RATE min(|rate_xy|^2, CAP_RATE2) + W_DACTION |d_action|^2
    (Euclidean norms)."""
    raise NotImplementedError


def terminal_reward(outcome: str, vz: float = 0.0, vh: float = 0.0, landing_error: float = 0.0) -> float:
    """One-off reward at the end of the episode.

    landed: +10 - 2(|vz| + vh + landing_error); bad_landing: -5 - 2(...);
    timeout: -20; hold_contact: -75; crash: -75; out_of_bounds: -75. Any other outcome: raise ValueError.
    """
    raise NotImplementedError


def action_to_command(action: np.ndarray, gimbal_limit: float, hover: float, thrust_max: float):
    """Map a policy action in [-1, 1]^3 to (gimbal (2,), thrust).

    Clip the action to [-1, 1] first. Gimbal = a[:2] * gimbal_limit.
    Thrust = hover + a[2] * (thrust_max - hover), clipped to [0, thrust_max].
    """
    raise NotImplementedError


def heading_frame_error(est_pos: np.ndarray, ref_pos: np.ndarray, yaw: float) -> np.ndarray:
    """est_pos - ref_pos (world, 3-vector) rotated into the heading frame: rotate x, y by -yaw, keep z."""
    raise NotImplementedError


def env_step(flight, action: np.ndarray, est, ref, vehicle) -> tuple[float, bool, str]:
    """One environment step on a tvcsim.episode.Flight that is at a control instant.

    1. Turn the action into a command (action_to_command) and hold it for one control period
       with flight.apply(gimbal, thrust, est).
    2. Step reward from the TRUE state after the step: flight.sim.pos, .vel, .tilt,
       .angvel_body[:2], with ref.pos and ref.vel; take d_action as zeros here.
    3. Decide whether the episode ended and how:
       - flight.touchdown is not None -> "hold_contact" if its time (index 3) < 5 s, else "landed"
         if tvcsim.episode.touchdown_failure(flight.max_tilt, vz, vh, tilt, err) == "", else
         "bad_landing". vz = -vel[2], vh = horizontal speed, err = horizontal distance from (0, 0).
       - flight.sim.tilt > 30 deg, or flight.failure == "tipped over in flight" -> "crash"
       - |ref.pos - flight.sim.pos| > 3 m -> "out_of_bounds"
       - flight.done otherwise -> "timeout"
       Add terminal_reward for the outcome.
    Return (reward, terminated, outcome or "").
    """
    raise NotImplementedError
