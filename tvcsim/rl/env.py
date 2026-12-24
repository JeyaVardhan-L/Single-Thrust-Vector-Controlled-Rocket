"""Gymnasium environment around tvcsim.episode.Flight.

The policy gets exactly what PID and LQR get: the estimator's output and the reference, at 100 Hz,
with the same output limits (gimbal +-6.5 deg per axis, thrust 0 to 26 N) and the same roll damper.
The observation is a fixed function of those (ObsBuilder), shared with PpoController so training
and evaluation see identical inputs.

Observation (18 values, scaled to roughly [-1, 1]):
    position error (3), velocity error (3)  estimate minus reference, in the heading frame (world
                                            rotated by the estimated yaw), because the gimbal acts
                                            in the body frame and yaw drifts
    tilt about body x, y (2)
    body rate (3)
    reference vertical velocity (1)         tells the policy whether it is holding or descending
    integral of position error (3)          clipped; gives the policy what the PID and LQR integrators
                                            give them (trim error, wrong mass)
    previous action (3)

Action (3 values in [-1, 1]): gimbal x and y as fractions of the gimbal limit, and thrust as
hover thrust + a * (thrust_max - hover thrust), clipped to [0, thrust_max]. Both use the nominal
vehicle, as the classical controllers do.
"""

from __future__ import annotations

from collections.abc import Sequence

import gymnasium as gym
import numpy as np

from tvcsim.control.base import Reference
from tvcsim.episode import HOLD_END, Flight, touchdown_failure
from tvcsim.estimator import Estimate
from tvcsim.rl import reward as rw
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import Vehicle, load_vehicle

OBS_DIM, ACT_DIM = 18, 3
INTEGRAL_LIMIT = 2.0  # m s
# Case seeds for training are drawn from here: far from the tuning (0-99) and test (100000-100199) seeds.
TRAIN_SEED_LO, TRAIN_SEED_HI = 10_000_000, 2**31 - 1


class ObsBuilder:
    def __init__(self, vehicle: Vehicle):
        self.dt = 1.0 / vehicle.control_rate
        self.reset()

    def reset(self) -> None:
        self.integral = np.zeros(3)
        self.prev_action = np.zeros(ACT_DIM)

    def __call__(self, est: Estimate, ref: Reference) -> np.ndarray:
        c, s = np.cos(est.yaw), np.sin(est.yaw)
        to_heading = np.array([[c, s, 0.0], [-s, c, 0.0], [0.0, 0.0, 1.0]])
        e_pos = to_heading @ (est.pos - ref.pos)
        e_vel = to_heading @ (est.vel - ref.vel)
        self.integral = np.clip(self.integral + e_pos * self.dt, -INTEGRAL_LIMIT, INTEGRAL_LIMIT)
        obs = np.concatenate(
            [
                np.clip(e_pos, -3.0, 3.0),
                np.clip(e_vel / 2.0, -3.0, 3.0),
                est.tilt / 0.5,
                np.clip(est.rate / 3.0, -3.0, 3.0),
                [ref.vel[2] / 0.25],
                self.integral / INTEGRAL_LIMIT,
                self.prev_action,
            ]
        )
        return obs.astype(np.float32)


def action_to_command(action: np.ndarray, vehicle: Vehicle) -> tuple[np.ndarray, float]:
    a = np.clip(np.asarray(action, dtype=float), -1.0, 1.0)
    gimbal = a[:2] * vehicle.gimbal_limit
    hover = vehicle.hover_thrust
    # 0 is hover; +1 is full thrust and -1 is off, so both ends are reachable at any thrust-to-weight
    thrust = float(np.clip(hover + a[2] * (vehicle.thrust_max - hover if a[2] > 0 else hover), 0.0, vehicle.thrust_max))
    return gimbal, thrust


class TvcEnv(gym.Env):
    """Hover, hold, descend and land. One step is one 10 ms control period.

    scenarios: the case distribution to train on. ("nominal",) is training without domain
    randomisation; SCENARIOS (all seven, picked uniformly) is with it.
    """

    metadata = {"render_modes": []}

    def __init__(
        self,
        scenarios: Sequence[str] = ("nominal",),
        train_tilt_limit: float = rw.TRAIN_TILT_LIMIT,
        train_pos_limit: float = rw.TRAIN_POS_LIMIT,
    ):
        self.vehicle = load_vehicle()
        self.scenarios = tuple(scenarios)
        for s in self.scenarios:
            if s not in SCENARIOS:
                raise ValueError(s)
        self.train_tilt_limit = train_tilt_limit
        self.train_pos_limit = train_pos_limit
        self.obs_builder = ObsBuilder(self.vehicle)
        self.observation_space = gym.spaces.Box(-np.inf, np.inf, (OBS_DIM,), np.float32)
        self.action_space = gym.spaces.Box(-1.0, 1.0, (ACT_DIM,), np.float32)
        self.flight: Flight | None = None

    def reset(self, *, seed: int | None = None, options: dict | None = None):
        super().reset(seed=seed)
        options = options or {}
        scenario = options.get("scenario") or self.scenarios[self.np_random.integers(len(self.scenarios))]
        case_seed = options.get("case_seed")
        if case_seed is None:
            case_seed = int(self.np_random.integers(TRAIN_SEED_LO, TRAIN_SEED_HI))
        self.flight = Flight(sample(scenario, case_seed, self.vehicle), self.vehicle)
        self.obs_builder.reset()
        self._est, self._ref = self.flight.observe()
        return self.obs_builder(self._est, self._ref), {"scenario": scenario, "case_seed": case_seed}

    def step(self, action):
        f, v = self.flight, self.vehicle
        action = np.clip(np.asarray(action, dtype=float), -1.0, 1.0)
        d_action = action - self.obs_builder.prev_action
        self.obs_builder.prev_action = action.copy()
        gimbal, thrust = action_to_command(action, v)
        ref = self._ref
        f.apply(gimbal, thrust, self._est)
        sim = f.sim
        tilt = sim.tilt
        r = rw.step_reward(
            ref.pos - sim.pos, ref.vel - sim.vel, tilt, sim.angvel_body[:2], d_action, 1.0 / v.control_rate
        )

        terminated, truncated, outcome = False, False, ""
        if f.touchdown is not None:
            vel, td_tilt, pos, t_contact = f.touchdown
            vz, vh, err = float(-vel[2]), float(np.linalg.norm(vel[:2])), float(np.linalg.norm(pos[:2]))
            if t_contact < HOLD_END:
                outcome = "hold_contact"
            elif touchdown_failure(f.max_tilt, vz, vh, td_tilt, err) == "":
                outcome = "landed"
            else:
                outcome = "bad_landing"
            r += rw.terminal_reward(outcome, vz, vh, err)
            terminated = True
        elif (f.done and f.failure == "tipped over in flight") or tilt > self.train_tilt_limit:
            outcome = "crash"
            r += rw.terminal_reward(outcome)
            terminated = True
        elif np.linalg.norm(ref.pos - sim.pos) > self.train_pos_limit:
            outcome = "out_of_bounds"
            r += rw.terminal_reward(outcome)
            terminated = True
        elif f.done:
            # 14 s limit: a real end of the task, so it is a termination, not a truncation.
            outcome = "timeout"
            r += rw.terminal_reward(outcome)
            terminated = True

        info = {}
        if terminated:
            info = {"outcome": outcome, "success": float(outcome == "landed")}
            obs = self.obs_builder(f.est.estimate(), self._ref)
        else:
            self._est, self._ref = f.observe()
            obs = self.obs_builder(self._est, self._ref)
        return obs, float(r), terminated, truncated, info
