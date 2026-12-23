"""Push each controller past the benchmark ranges and find where it breaks.

    uv run python -m tvcsim.stress --controllers PID LQR PPO     # writes results/stress/

One disturbance at a time is set to a fixed level on top of the nominal case (the small random
imperfect hover start of every case is kept). Each level runs the same 50 held-out seeds for every
controller (paired). The sweeps go beyond the training and tuning ranges (marked on the plot):

    initial tilt     0 to 50 deg            (benchmark range 10 to 30)
    steady wind      0 to 12 m/s, gusts 1   (benchmark range 1 to 6)
    servo slowdown   time constant x1 to x10 and rate limit / same factor (benchmark x2 to x5)
    mass error       -40 % to +60 %         (benchmark +-20 %)
    push             0 to 5 N for 0.1 s     (benchmark 0.5 to 3)

"Breaks" is the first level where the success rate falls below 50 %.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import time
from dataclasses import asdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np

from tvcsim.episode import run_episode
from tvcsim.evaluate import REPO, color_of, make_controller, wilson
from tvcsim.scenarios import Case, sample
from tvcsim.vehicle import Vehicle, load_vehicle

SEEDS = range(100_000, 100_050)
SWEEPS = {
    "initial_tilt_deg": ([0, 10, 20, 25, 30, 35, 40, 45, 50], (10, 30)),
    "wind_mps": ([0, 2, 4, 6, 7, 8, 9, 10, 12], (1, 6)),
    "servo_slowdown": ([1, 2, 3, 4, 5, 6, 7, 8, 10], (2, 5)),
    "mass_error_pct": ([-40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60], (-20, 20)),
    "push_n": ([0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5], (0.5, 3)),
}


def stress_case(sweep: str, level: float, seed: int, nominal: Vehicle) -> Case:
    case = sample("nominal", seed, nominal)
    rng = np.random.default_rng([seed, 99])
    a = rng.uniform(0, 2 * np.pi)
    d2 = np.array([np.cos(a), np.sin(a)])
    d3 = np.array([d2[0], d2[1], 0.0])
    if sweep == "initial_tilt_deg":
        case.tilt0 = np.radians(level) * d2
    elif sweep == "wind_mps":
        case.wind_steady, case.gust_std = level * d3, 1.0
    elif sweep == "servo_slowdown":
        case.vehicle = nominal.with_changes(
            gimbal_time_constant=nominal.gimbal_time_constant * level,
            gimbal_rate_limit=nominal.gimbal_rate_limit / level,
        )
    elif sweep == "mass_error_pct":
        case.vehicle = nominal.with_changes(mass=nominal.mass * (1 + level / 100))
    elif sweep == "push_n":
        case.push_force = level * d3
    else:
        raise ValueError(sweep)
    case.scenario = f"{sweep}={level}"
    return case


def _run(job):
    controller, sweep, level, seed = job
    v = load_vehicle()
    r = asdict(run_episode(make_controller(controller, v), stress_case(sweep, level, seed, v), v))
    r.pop("trace")
    r.update(sweep=sweep, level=level)
    return r


def summarise(rows: list[dict]) -> list[dict]:
    out = []
    for sweep, (levels, rng) in SWEEPS.items():
        for c in sorted({r["controller"] for r in rows}):
            cell = {"sweep": sweep, "controller": c, "benchmark_range": rng, "levels": []}
            for lv in levels:
                rs = [r for r in rows if r["sweep"] == sweep and r["controller"] == c and r["level"] == lv]
                if not rs:
                    continue
                k = sum(r["success"] for r in rs)
                lo, hi = wilson(k, len(rs))
                cell["levels"].append({"level": lv, "n": len(rs), "success": k / len(rs), "ci": [lo, hi]})
            breaks = [x["level"] for x in cell["levels"] if x["success"] < 0.5]
            if sweep == "mass_error_pct":
                low = [x for x in breaks if x < 0]
                high = [x for x in breaks if x > 0]
                cell["breaks_at"] = [max(low) if low else None, min(high) if high else None]
            else:
                cell["breaks_at"] = min(breaks) if breaks else None
            out.append(cell)
    return out


LABELS = {
    "initial_tilt_deg": "initial tilt (deg)",
    "wind_mps": "steady wind (m/s) + 1 m/s gusts",
    "servo_slowdown": "servo slowdown factor",
    "mass_error_pct": "mass error (%)",
    "push_n": "push at the top, 0.1 s (N)",
}


def plot(summary: list[dict], out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(1, len(SWEEPS), figsize=(4 * len(SWEEPS), 3.4), sharey=True)
    for ax, sweep in zip(axes, SWEEPS, strict=True):
        lo, hi = SWEEPS[sweep][1]
        ax.axvspan(lo, hi, color="0.85", lw=0, label="benchmark range")
        for cell in (c for c in summary if c["sweep"] == sweep):
            x = [p["level"] for p in cell["levels"]]
            y = [100 * p["success"] for p in cell["levels"]]
            e = np.array(
                [[100 * (p["success"] - p["ci"][0]), 100 * (p["ci"][1] - p["success"])] for p in cell["levels"]]
            )
            ax.errorbar(
                x,
                y,
                yerr=e.T,
                marker="o",
                ms=3,
                capsize=2,
                lw=1.4,
                label=cell["controller"],
                color=color_of(cell["controller"]),
            )
        ax.axhline(50, color="0.5", lw=0.6, ls=":")
        ax.set_xlabel(LABELS[sweep])
        ax.set_ylim(-3, 103)
    axes[0].set_ylabel("success (%), 50 held-out seeds")
    axes[0].legend(frameon=False, fontsize=8, loc="lower left")
    fig.tight_layout()
    fig.savefig(out / "stress.png", dpi=120)
    plt.close(fig)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--controllers", nargs="+", default=["PID", "LQR", "PPO"])
    ap.add_argument("--sweeps", nargs="+", default=list(SWEEPS))
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 2))
    ap.add_argument("--out", type=Path, default=REPO / "results" / "stress")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    jobs = [(c, s, lv, k) for c in args.controllers for s in args.sweeps for lv in SWEEPS[s][0] for k in SEEDS]
    t0 = time.time()
    with Pool(args.workers) as pool:
        rows = pool.map(_run, jobs, chunksize=4)
    with open(args.out / "episodes.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    summary = summarise(rows)
    (args.out / "summary.json").write_text(json.dumps(summary, indent=1))
    plot(summary, args.out)
    for c in summary:
        print(f"{c['sweep']:18s} {c['controller']:4s} breaks at {c['breaks_at']}")
    print(f"{len(rows)} episodes in {time.time() - t0:.0f} s -> {args.out}")


if __name__ == "__main__":
    main()
