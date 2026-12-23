"""A trained PPO policy as a benchmark Controller.

The SB3 actor (MLP with tanh, then a linear head for the action mean) is copied into NumPy, so
evaluation needs no PyTorch and runs single-threaded in each worker. The deterministic action is
the mean, clipped to [-1, 1], exactly what SB3's predict(deterministic=True) returns
(tests/test_rl_env.py checks the two agree).
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from tvcsim.control.base import Command, Reference
from tvcsim.estimator import Estimate
from tvcsim.rl.env import ObsBuilder, action_to_command
from tvcsim.vehicle import Vehicle


class NumpyPolicy:
    def __init__(self, weights: list[tuple[np.ndarray, np.ndarray]]):
        self.layers = weights  # hidden layers (tanh) then the output layer (linear)

    @classmethod
    def from_sb3(cls, model) -> NumpyPolicy:
        p = model.policy
        layers = [m for m in p.mlp_extractor.policy_net if hasattr(m, "weight")] + [p.action_net]
        return cls(
            [(m.weight.detach().numpy().astype(np.float64), m.bias.detach().numpy().astype(np.float64)) for m in layers]
        )

    @classmethod
    def load(cls, path: Path) -> NumpyPolicy:
        z = np.load(path)
        n = len(z.files) // 2
        return cls([(z[f"w{i}"], z[f"b{i}"]) for i in range(n)])

    def save(self, path: Path) -> None:
        arrays = {}
        for i, (w, b) in enumerate(self.layers):
            arrays[f"w{i}"], arrays[f"b{i}"] = w, b
        np.savez(path, **arrays)

    def __call__(self, obs: np.ndarray) -> np.ndarray:
        x = np.asarray(obs, dtype=np.float64)
        for w, b in self.layers[:-1]:
            x = np.tanh(w @ x + b)
        w, b = self.layers[-1]
        return np.clip(w @ x + b, -1.0, 1.0)


class PpoController:
    def __init__(self, vehicle: Vehicle, policy: NumpyPolicy, name: str = "PPO"):
        self.v, self.policy, self.name = vehicle, policy, name
        self.obs = ObsBuilder(vehicle)

    def reset(self) -> None:
        self.obs.reset()

    def act(self, est: Estimate, ref: Reference) -> Command:
        action = self.policy(self.obs(est, ref))
        self.obs.prev_action = action.copy()
        gimbal, thrust = action_to_command(action, self.v)
        return Command(gimbal=gimbal, thrust=thrust)
