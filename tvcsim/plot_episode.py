"""Plot one episode for several controllers side by side (same scenario and seed).

uv run python -m tvcsim.plot_episode push 100003 --out results/test/push_100003.png
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np

from tvcsim.episode import HOLD_END, run_episode
from tvcsim.evaluate import color_of, make_controller
from tvcsim.scenarios import sample
from tvcsim.vehicle import load_vehicle


def plot(scenario: str, seed: int, controllers: list[str], out: Path) -> list[str]:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    v = load_vehicle()
    fig, axes = plt.subplots(4, 1, figsize=(8, 8), sharex=True)
    lines = []
    for name in controllers:
        r = run_episode(make_controller(name, v), sample(scenario, seed, v), v, record=True)
        a = r.trace.arrays()
        t = a["t"]
        err = np.linalg.norm(a["pos"][:, :2] - a["ref"][:, :2], axis=1)
        col = color_of(name)
        label = f"{name}: {'success' if r.success else r.failure}"
        axes[0].plot(t, np.degrees(a["tilt"]), label=label, color=col)
        axes[1].plot(t, err, color=col)
        axes[2].plot(t, a["pos"][:, 2], color=col)
        axes[3].plot(t, np.degrees(np.abs(a["gimbal_cmd"]).max(axis=1)), color=col, lw=0.8)
        lines.append(f"{name}: success={r.success} {r.failure} max tilt {r.max_tilt_deg:.1f} deg")
    axes[0].axhline(30, color="k", lw=0.6, ls="--")
    axes[0].set_ylabel("tilt (deg)")
    axes[1].set_ylabel("horizontal error (m)")
    axes[2].set_ylabel("height (m)")
    axes[3].axhline(np.degrees(v.gimbal_limit), color="k", lw=0.6, ls="--")
    axes[3].set_ylabel("max |gimbal cmd| (deg)")
    axes[3].set_xlabel("time (s)")
    for ax in axes:
        ax.axvline(HOLD_END, color="0.6", lw=0.6)
    axes[0].legend(frameon=False, fontsize=8)
    axes[0].set_title(f"{scenario}, seed {seed}")
    fig.tight_layout()
    out.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out, dpi=110)
    plt.close(fig)
    return lines


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("scenario")
    ap.add_argument("seed", type=int)
    ap.add_argument("--controllers", nargs="+", default=["PID", "LQR"])
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    for line in plot(args.scenario, args.seed, args.controllers, args.out):
        print(line)


if __name__ == "__main__":
    main()
