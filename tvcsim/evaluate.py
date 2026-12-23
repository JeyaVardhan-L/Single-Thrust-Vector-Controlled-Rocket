"""Run the frozen evaluation protocol (docs/evaluation.md) and write the results table and plots.

    uv run python -m tvcsim.evaluate --split test                # held-out seeds, all controllers
    uv run python -m tvcsim.evaluate --split tune --episodes 50  # tuning seeds only

Outputs go to results/<split>/: episodes.csv (one row per episode), table.md, summary.json,
breakdown.md (success against disturbance size) and plots. The run is deterministic: a
(scenario, seed) pair is the same case for every controller.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import time
from dataclasses import asdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np

from tvcsim.episode import run_episode
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import load_vehicle

REPO = Path(__file__).resolve().parents[1]
# Seed splits (docs/evaluation.md). Tuning uses only TUNE_SEEDS; TEST_SEEDS are for final tables.
TUNE_SEEDS = range(0, 100)
TEST_SEEDS = range(100_000, 100_200)
METRICS = (
    "max_tilt_deg",
    "hold_tilt_rms_deg",
    "hold_pos_rms",
    "recovery_time",
    "touchdown_vz",
    "touchdown_vh",
    "touchdown_tilt_deg",
    "landing_error",
    "gimbal_rms_deg",
    "thrust_rms",
    "saturation_frac",
)


TUNED = REPO / "results" / "tuning"
# Same colours as the website (web/results.css), checked for colour-blind separation.
CONTROLLER_COLORS = {"PID": "#257de0", "LQR": "#f47230", "PPO": "#00b894"}


def color_of(name: str) -> str | None:
    """Colour for a controller; PPO-<condition>-s<seed> runs share the PPO colour."""
    return CONTROLLER_COLORS.get(name.split("-")[0])


PPO_DIR = REPO / "results" / "ppo"


def make_controller(name: str, vehicle):
    """Controller with the parameters chosen by tvcsim.tune (results/tuning/<name>.json).

    PPO-<condition>-s<seed> is one trained policy (results/ppo/<condition>/seed<seed>/policy.npz);
    PPO is the policy picked on the tuning seeds (results/ppo/selected.json).
    """
    from tvcsim.control.lqr import Lqr, LqrWeights
    from tvcsim.control.pid import CascadedPid, PidGains

    if name.startswith("PPO"):
        from tvcsim.rl.policy import NumpyPolicy, PpoController

        if name == "PPO":
            sel = json.loads((PPO_DIR / "selected.json").read_text())
            condition, seed = sel["condition"], sel["seed"]
        else:
            _, condition, s = name.split("-")
            seed = int(s.removeprefix("s"))
        return PpoController(vehicle, NumpyPolicy.load(PPO_DIR / condition / f"seed{seed}" / "policy.npz"), name)

    path = TUNED / f"{name}.json"
    params = json.loads(path.read_text())["best_params"] if path.exists() else {}
    if name == "PID":
        return CascadedPid(vehicle, PidGains(**params))
    if name == "LQR":
        return Lqr(vehicle, LqrWeights(**{k: tuple(x) if isinstance(x, list) else x for k, x in params.items()}))
    raise ValueError(name)


def _run(job: tuple[str, str, int]) -> dict:
    controller, scenario, seed = job
    v = load_vehicle()
    r = run_episode(make_controller(controller, v), sample(scenario, seed, v), v)
    row = asdict(r)
    row.pop("trace")
    return row


def wilson(k: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """Wilson score interval for a binomial proportion (95 % by default)."""
    if n == 0:
        return float("nan"), float("nan")
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return max(0.0, c - h), min(1.0, c + h)


def run_all(controllers: list[str], scenarios: list[str], seeds: list[int], workers: int) -> list[dict]:
    jobs = [(c, s, k) for c in controllers for s in scenarios for k in seeds]
    with Pool(workers) as pool:
        return pool.map(_run, jobs, chunksize=4)


def summarise(rows: list[dict]) -> list[dict]:
    out = []
    keys = sorted({(r["scenario"], r["controller"]) for r in rows}, key=lambda k: (SCENARIOS.index(k[0]), k[1]))
    for scenario, controller in keys:
        rs = [r for r in rows if r["scenario"] == scenario and r["controller"] == controller]
        n, k = len(rs), sum(r["success"] for r in rs)
        lo, hi = wilson(k, n)
        s = {"scenario": scenario, "controller": controller, "n": n, "success": k / n, "ci_lo": lo, "ci_hi": hi}
        for m in METRICS:
            vals = np.array([r[m] for r in rs], dtype=float)
            vals = vals[np.isfinite(vals)]
            s[m] = float(np.median(vals)) if len(vals) else float("nan")
        s["recovered_frac"] = float(np.mean([np.isfinite(r["recovery_time"]) for r in rs]))
        fails: dict[str, int] = {}
        for r in rs:
            if not r["success"]:
                fails[r["failure"]] = fails.get(r["failure"], 0) + 1
        s["failures"] = fails
        out.append(s)
    return out


def table_md(summary: list[dict]) -> str:
    head = (
        "| Scenario | Controller | n | Success (95 % CI) | Hold tilt RMS (deg) | Hold position RMS (m) | "
        "Recovery (s) [recovered] | Landing error (m) | Touchdown speed (m/s) | Gimbal RMS (deg) | Saturated | "
        "Main failure |\n"
    )
    head += "|" + "---|" * 12 + "\n"
    lines = []
    for s in summary:
        main_fail = max(s["failures"].items(), key=lambda kv: kv[1]) if s["failures"] else ("", 0)
        fail = f"{main_fail[0]} ({main_fail[1]})" if main_fail[1] else ""
        lines.append(
            f"| {s['scenario']} | {s['controller']} | {s['n']} | {s['success']:.1%} "
            f"[{s['ci_lo']:.1%}, {s['ci_hi']:.1%}] | {s['hold_tilt_rms_deg']:.2f} | {s['hold_pos_rms']:.3f} | "
            f"{s['recovery_time']:.2f} [{s['recovered_frac']:.0%}] | {s['landing_error']:.3f} | "
            f"{s['touchdown_vz']:.2f} | {s['gimbal_rms_deg']:.2f} | {s['saturation_frac']:.1%} | {fail} |"
        )
    note = (
        "\nMedians over all episodes in the cell (landing and touchdown metrics over episodes that touched down; "
        "recovery time over episodes that recovered, with the fraction that recovered in brackets).\n"
    )
    return head + "\n".join(lines) + "\n" + note


def plot(summary: list[dict], rows: list[dict], out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    controllers = sorted({s["controller"] for s in summary})
    # PID, LQR and PPO keep their colours; individual training runs get others that do not clash with them.
    extra = iter(["#007f66", "#00b894", "#6a4ce2", "#9887ef", "#8c564b", "#7f7f7f", "#e377c2", "#bcbd22"])
    colors = {c: CONTROLLER_COLORS.get(c) or next(extra) for c in controllers}
    scen = [s for s in SCENARIOS if any(x["scenario"] == s for x in summary)]
    fig, ax = plt.subplots(figsize=(9, 4.2 if len(controllers) > 4 else 3.8))
    w = 0.8 / len(controllers)
    for i, c in enumerate(controllers):
        ss = [next(x for x in summary if x["scenario"] == s and x["controller"] == c) for s in scen]
        y = np.array([x["success"] for x in ss]) * 100
        # Clipped at 0: at 100 % the Wilson upper bound can sit a rounding error below the estimate.
        err = np.clip(np.array([[x["success"] - x["ci_lo"], x["ci_hi"] - x["success"]] for x in ss]).T * 100, 0, None)
        ax.bar(
            np.arange(len(scen)) + (i - (len(controllers) - 1) / 2) * w,
            y,
            w,
            yerr=err,
            capsize=3,
            label=c,
            color=colors[c],
        )
    ax.set_xticks(np.arange(len(scen)), [s.replace("_", "\n") for s in scen])
    ax.set_ylabel("success rate (%)")
    ax.set_ylim(0, 105)
    ax.legend(frameon=False, ncol=min(len(controllers), 4), fontsize=8, loc="upper center", bbox_to_anchor=(0.5, -0.2))
    ax.set_title("Success rate per scenario, 95 % Wilson interval")
    fig.tight_layout()
    fig.savefig(out / "success.png", dpi=120)
    plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(10, 3.6))
    for ax, m, label in [
        (axes[0], "hold_pos_rms", "hold position RMS (m)"),
        (axes[1], "max_tilt_deg", "max tilt in flight (deg)"),
    ]:
        data, pos, cols = [], [], []
        for j, s in enumerate(scen):
            for i, c in enumerate(controllers):
                vals = np.array([r[m] for r in rows if r["scenario"] == s and r["controller"] == c], float)
                data.append(vals[np.isfinite(vals)])
                pos.append(j + (i - (len(controllers) - 1) / 2) * w)
                cols.append(colors[c])
        bp = ax.boxplot(data, positions=pos, widths=w * 0.9, patch_artist=True, showfliers=False)
        for patch, col in zip(bp["boxes"], cols, strict=True):
            patch.set_facecolor(col)
            patch.set_alpha(0.6)
        ax.set_xticks(np.arange(len(scen)), [s.replace("_", "\n") for s in scen], fontsize=8)
        ax.set_ylabel(label)
        if m == "hold_pos_rms":
            ax.set_yscale("log")
    fig.tight_layout()
    fig.savefig(out / "metrics.png", dpi=120)
    plt.close(fig)


def load_rows(path: Path) -> list[dict]:
    """Rows of an episodes.csv with their types restored."""
    with open(path) as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        r["seed"] = int(r["seed"])
        r["success"] = r["success"] == "True"
        for k in ("duration", *METRICS):
            r[k] = float(r[k]) if r[k] not in ("", "nan") else float("nan")
    return rows


def write_outputs(rows: list[dict], out: Path, config: dict) -> list[dict]:
    summary = summarise(rows)
    (out / "summary.json").write_text(json.dumps({"config": config, "cells": summary}, indent=1))
    (out / "table.md").write_text(table_md(summary))
    plot(summary, rows, out)
    from tvcsim.breakdown import HEADER, breakdown

    (out / "breakdown.md").write_text(HEADER + breakdown(rows))
    return summary


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--split", choices=["tune", "test"], required=True)
    ap.add_argument("--episodes", type=int, default=None, help="episodes per cell (default: all seeds of the split)")
    ap.add_argument("--controllers", nargs="+", default=["PID", "LQR"])
    ap.add_argument("--scenarios", nargs="+", default=list(SCENARIOS))
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 2))
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--from-csv", action="store_true", help="rebuild table and plots from <out>/episodes.csv")
    args = ap.parse_args()
    seeds = list(TUNE_SEEDS if args.split == "tune" else TEST_SEEDS)
    if args.episodes:
        seeds = seeds[: args.episodes]
    out = args.out or REPO / "results" / args.split
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    if args.from_csv:
        rows = load_rows(out / "episodes.csv")
        config = json.loads((out / "summary.json").read_text())["config"]
        summary = write_outputs(rows, out, config)
        print(table_md(summary))
        return
    rows = run_all(args.controllers, args.scenarios, seeds, args.workers)
    with open(out / "episodes.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    config = {
        "split": args.split,
        "seeds": [seeds[0], seeds[-1]],
        "episodes_per_cell": len(seeds),
        "controllers": args.controllers,
        "scenarios": args.scenarios,
    }
    summary = write_outputs(rows, out, config)
    print(table_md(summary))
    print(f"{len(rows)} episodes in {time.time() - t0:.0f} s -> {out}")


if __name__ == "__main__":
    main()
