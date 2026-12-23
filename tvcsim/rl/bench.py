"""Measure environment throughput to plan the training budget.

    uv run python -m tvcsim.rl.bench        # writes results/ppo/throughput.json

Runs the environment with random actions (crashes make episodes short, so resets are counted
too): one env in this process, then SubprocVecEnv with 1, 5 and 10 workers.
"""

from __future__ import annotations

import json
import os
import platform
import time

import numpy as np

from tvcsim.rl.train import RESULTS
from tvcsim.scenarios import SCENARIOS

STEPS = 4000


def _single() -> float:
    from tvcsim.rl.env import TvcEnv

    env = TvcEnv(SCENARIOS)
    env.reset(seed=0)
    rng = np.random.default_rng(0)
    t0 = time.perf_counter()
    for _ in range(STEPS):
        _, _, term, trunc, _ = env.step(rng.uniform(-0.3, 0.3, 3))
        if term or trunc:
            env.reset()
    return STEPS / (time.perf_counter() - t0)


def _vec(n: int) -> float:
    from stable_baselines3.common.vec_env import SubprocVecEnv

    from tvcsim.rl.env import TvcEnv

    venv = SubprocVecEnv([lambda: TvcEnv(SCENARIOS) for _ in range(n)])
    venv.seed(0)
    venv.reset()
    rng = np.random.default_rng(0)
    rounds = max(STEPS // n, 200)
    t0 = time.perf_counter()
    for _ in range(rounds):
        venv.step(rng.uniform(-0.3, 0.3, (n, 3)))
    rate = rounds * n / (time.perf_counter() - t0)
    venv.close()
    return rate


def main() -> None:
    res = {
        "cpu": platform.processor() or platform.machine(),
        "cores": os.cpu_count(),
        "single_env_steps_per_s": round(_single(), 1),
        "vec_env_steps_per_s": {n: round(_vec(n), 1) for n in (1, 5, 10)},
    }
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "throughput.json").write_text(json.dumps(res, indent=1))
    print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
