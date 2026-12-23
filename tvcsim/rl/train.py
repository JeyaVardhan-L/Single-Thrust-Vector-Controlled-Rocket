"""Train one PPO policy from tvcsim/config/ppo.toml.

    uv run python -m tvcsim.rl.train --condition dr --seed 0
    uv run python -m tvcsim.rl.train --condition nominal --seed 0 --timesteps 200000   # quick run

Writes results/ppo/<condition>/seed<k>/: model.zip (SB3), policy.npz (NumPy actor used for
evaluation), curve.csv (training episodes binned by step: success rate, return, length) and
meta.json (config, steps per second, wall time). Monitor logs and intermediate checkpoints go
to runs/ (not committed).
"""

from __future__ import annotations

import os

# One BLAS/OpenMP thread per process, set before NumPy loads. With the default (one thread per core
# in each of the 11 processes) training ran at about 300 steps/s instead of about 2000.
for _var in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_var, "1")

import argparse  # noqa: E402
import csv  # noqa: E402
import json  # noqa: E402
import time  # noqa: E402
import tomllib  # noqa: E402
from pathlib import Path  # noqa: E402

import numpy as np  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
CONFIG = REPO / "tvcsim" / "config" / "ppo.toml"
RESULTS = REPO / "results" / "ppo"
RUNS = REPO / "runs"
CURVE_BIN = 100_000
MIN_BIN_EPISODES = 20  # a bin with fewer (the last, partial one) is too noisy to plot


def load_config(path: Path = CONFIG) -> dict:
    return tomllib.loads(path.read_text())


def _make_env(scenarios: list[str], rank: int, seed: int, log_dir: Path):
    def thunk():
        from stable_baselines3.common.monitor import Monitor

        from tvcsim.rl.env import TvcEnv

        env = Monitor(TvcEnv(scenarios), str(log_dir / f"env{rank}"), info_keywords=("success",))
        env.reset(seed=seed * 1000 + rank)
        return env

    return thunk


def read_monitor(log_dir: Path) -> np.ndarray:
    """Training episodes from every env, in wall-clock order: (end step, return, length, success)."""
    rows = []
    for f in sorted(log_dir.glob("env*.monitor.csv")):
        with open(f) as fh:
            fh.readline()
            for r in csv.DictReader(fh):
                rows.append((float(r["t"]), float(r["r"]), int(r["l"]), float(r["success"])))
    rows.sort()
    if not rows:
        return np.zeros((0, 4))
    a = np.array(rows)
    return np.column_stack([np.cumsum(a[:, 2]), a[:, 1], a[:, 2], a[:, 3]])


def write_curve(episodes: np.ndarray, path: Path) -> None:
    with open(path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["step", "episodes", "success_rate", "mean_return", "mean_length_s"])
        if len(episodes) == 0:
            return
        edges = np.arange(0, episodes[-1, 0] + CURVE_BIN, CURVE_BIN)
        for lo, hi in zip(edges[:-1], edges[1:], strict=True):
            m = (episodes[:, 0] > lo) & (episodes[:, 0] <= hi)
            if m.sum() >= MIN_BIN_EPISODES:
                e = episodes[m]
                w.writerow(
                    [
                        int(hi),
                        int(m.sum()),
                        f"{e[:, 3].mean():.4f}",
                        f"{e[:, 1].mean():.3f}",
                        f"{e[:, 2].mean() / 100:.2f}",
                    ]
                )


def train(condition: str, seed: int, timesteps: int | None = None, out: Path | None = None) -> Path:
    import torch
    from stable_baselines3 import PPO
    from stable_baselines3.common.callbacks import BaseCallback, CheckpointCallback
    from stable_baselines3.common.vec_env import SubprocVecEnv

    from tvcsim.rl.policy import NumpyPolicy

    cfg = load_config()
    hp, budget = cfg["ppo"], cfg["budget"]
    scenarios = cfg["conditions"][condition]["scenarios"]
    total = int(timesteps or cfg["conditions"][condition].get("total_timesteps", budget["total_timesteps"]))
    out = out or RESULTS / condition / f"seed{seed}"
    log_dir = RUNS / condition / f"seed{seed}"
    out.mkdir(parents=True, exist_ok=True)
    log_dir.mkdir(parents=True, exist_ok=True)
    for f in log_dir.glob("env*.monitor.csv"):
        f.unlink()
    torch.set_num_threads(1)

    class TimeLimit(BaseCallback):
        def __init__(self, seconds: float):
            super().__init__()
            self.deadline = time.time() + seconds

        def _on_step(self) -> bool:
            return time.time() < self.deadline

    n_envs = hp["n_envs"]
    venv = SubprocVecEnv([_make_env(scenarios, i, seed, log_dir) for i in range(n_envs)])
    init_from = cfg["conditions"][condition].get("init_from")
    init_path = RESULTS / init_from / f"seed{seed}" / "model.zip" if init_from else None
    if init_path is not None:
        # Curriculum: continue training the same-seed policy of another condition.
        model = PPO.load(init_path, env=venv, device="cpu")
        model.set_random_seed(seed)
    else:
        model = PPO(
            "MlpPolicy",
            venv,
            n_steps=hp["n_steps"],
            batch_size=hp["batch_size"],
            n_epochs=hp["n_epochs"],
            learning_rate=hp["learning_rate"],
            gamma=hp["gamma"],
            gae_lambda=hp["gae_lambda"],
            clip_range=hp["clip_range"],
            ent_coef=hp["ent_coef"],
            vf_coef=hp["vf_coef"],
            max_grad_norm=hp["max_grad_norm"],
            policy_kwargs=dict(
                net_arch=dict(pi=hp["net_arch"], vf=hp["net_arch"]),
                activation_fn=torch.nn.Tanh,
                log_std_init=hp["log_std_init"],
            ),
            seed=seed,
            device="cpu",
            verbose=0,
        )
    callbacks = [
        TimeLimit(60 * budget["time_limit_minutes"]),
        CheckpointCallback(max(budget["checkpoint_every"] // n_envs, 1), str(log_dir / "checkpoints")),
    ]
    t0 = time.time()
    model.learn(total_timesteps=total, callback=callbacks)
    wall = time.time() - t0
    venv.close()

    model.save(out / "model.zip")
    NumpyPolicy.from_sb3(model).save(out / "policy.npz")
    episodes = read_monitor(log_dir)
    write_curve(episodes, out / "curve.csv")
    meta = {
        "condition": condition,
        "seed": seed,
        "scenarios": scenarios,
        "init_from": str(init_path.relative_to(REPO)) if init_path else None,
        "timesteps": int(model.num_timesteps),
        "requested_timesteps": total,
        "stopped_by_time_limit": int(model.num_timesteps) < total,
        "wall_seconds": round(wall, 1),
        "steps_per_second": round(model.num_timesteps / wall, 1),
        "training_episodes": int(len(episodes)),
        "final_training_success": float(episodes[-2000:, 3].mean()) if len(episodes) else None,
        "config": hp,
    }
    (out / "meta.json").write_text(json.dumps(meta, indent=1))
    print(json.dumps({k: meta[k] for k in meta if k != "config"}))
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--condition", choices=["nominal", "dr"], required=True)
    ap.add_argument("--seed", type=int, required=True)
    ap.add_argument("--timesteps", type=int, default=None)
    ap.add_argument("--out", type=Path, default=None)
    args = ap.parse_args()
    train(args.condition, args.seed, args.timesteps, args.out)


if __name__ == "__main__":
    main()
