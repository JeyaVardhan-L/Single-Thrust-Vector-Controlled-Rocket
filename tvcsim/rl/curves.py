"""Plot the learning curve of every training run.

    uv run python -m tvcsim.rl.curves      # writes results/ppo/learning_curves.png

Training-episode success rate and return against environment steps, one line per seed, for each
condition. Training episodes are random draws from the condition's own distribution (nominal only,
or all seven scenarios), so the two conditions' curves measure different things; the like-for-like
comparison is the tuning-seed evaluation (results/ppo/tune/).
"""

from __future__ import annotations

import csv
from pathlib import Path

import numpy as np

from tvcsim.rl.train import RESULTS


def load_curves(root: Path = RESULTS) -> dict[str, dict[int, dict[str, np.ndarray]]]:
    out: dict[str, dict[int, dict[str, np.ndarray]]] = {}
    for f in sorted(root.glob("*/seed*/curve.csv")):
        condition, seed = f.parent.parent.name, int(f.parent.name.removeprefix("seed"))
        with open(f) as fh:
            rows = list(csv.DictReader(fh))
        if rows:
            out.setdefault(condition, {})[seed] = {k: np.array([float(r[k]) for r in rows]) for k in rows[0]}
    return out


def plot(root: Path = RESULTS) -> Path:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    curves = load_curves(root)
    conditions = [c for c in ("nominal", "dr") if c in curves]
    titles = {"nominal": "nominal only, from scratch", "dr": "domain randomisation, from the nominal policy"}
    fig, axes = plt.subplots(2, len(conditions), figsize=(5 * len(conditions), 6), sharex=True, squeeze=False)
    for j, c in enumerate(conditions):
        for seed, d in sorted(curves[c].items()):
            axes[0, j].plot(d["step"] / 1e6, 100 * d["success_rate"], label=f"seed {seed}", lw=1.2)
            axes[1, j].plot(d["step"] / 1e6, d["mean_return"], lw=1.2)
        axes[0, j].set_title(titles[c])
        axes[0, j].set_ylim(-2, 102)
        axes[1, j].set_xlabel("environment steps (millions, 10 ms each)")
        axes[0, j].legend(frameon=False, fontsize=8)
    axes[0, 0].set_ylabel("training episodes landed (%)")
    axes[1, 0].set_ylabel("mean episode return")
    fig.tight_layout()
    path = root / "learning_curves.png"
    fig.savefig(path, dpi=120)
    plt.close(fig)
    return path


if __name__ == "__main__":
    print(plot())
