"""Tune PID gains and LQR weights on the tuning seeds only.

Method (the same budget for both controllers): start from the analytic design (pole placement for
PID, Bryson's rule for LQR), then coordinate search: for each parameter in turn try a set of
multipliers with the others fixed, keep the best, and make two passes. Each candidate runs every
scenario on tuning seeds 0-39. Score = number of successful episodes, ties broken by the median
hold position error (smaller is better). Seeds 40-99 are left for checking the tuned result.

    uv run python -m tvcsim.tune --controller PID
    uv run python -m tvcsim.tune --controller LQR

Writes results/tuning/<controller>.json with every candidate tried and the chosen parameters.
"""

from __future__ import annotations

import argparse
import json
import os
import time
from dataclasses import asdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np

from tvcsim.control.lqr import Lqr, LqrWeights
from tvcsim.control.pid import CascadedPid, PidGains
from tvcsim.episode import run_episode
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import load_vehicle

REPO = Path(__file__).resolve().parents[1]
SEARCH_SEEDS = range(0, 40)
MULTIPLIERS = (0.5, 0.7, 1.0, 1.4, 2.0)
PID_PARAMS = ("pos_kp", "pos_kd", "pos_ki", "att_kp", "rate_kp", "rate_ki", "alt_kp", "alt_kd")
LQR_PARAMS = ("pos", "vel", "tilt", "rate", "integral", "gimbal_cmd", "thrust_cmd")


def build(controller: str, params: dict):
    v = load_vehicle()
    if controller == "PID":
        return CascadedPid(v, PidGains(**params))
    w = {k: (tuple(x) if isinstance(x, list) else x) for k, x in params.items()}
    return Lqr(v, LqrWeights(**w))


def _episode(job) -> tuple[bool, float]:
    controller, params, scenario, seed = job
    v = load_vehicle()
    r = run_episode(build(controller, params), sample(scenario, seed, v), v)
    return r.success, r.hold_pos_rms


def score(pool: Pool, controller: str, params: dict) -> tuple[float, int, float]:
    jobs = [(controller, params, s, k) for s in SCENARIOS for k in SEARCH_SEEDS]
    res = pool.map(_episode, jobs, chunksize=4)
    wins = sum(ok for ok, _ in res)
    pos = float(np.nanmedian([p for _, p in res]))
    return wins + (1.0 - min(pos, 1.0)), wins, pos


def scale(params: dict, key: str, m: float) -> dict:
    p = dict(params)
    x = p[key]
    p[key] = [m * e for e in x] if isinstance(x, (list, tuple)) else m * x
    return p


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--controller", choices=["PID", "LQR"], required=True)
    ap.add_argument("--passes", type=int, default=2)
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 2))
    args = ap.parse_args()
    if args.controller == "PID":
        params, keys = asdict(PidGains()), PID_PARAMS
    else:
        params = {k: (list(x) if isinstance(x, tuple) else x) for k, x in asdict(LqrWeights()).items()}
        keys = LQR_PARAMS
    out = REPO / "results" / "tuning"
    out.mkdir(parents=True, exist_ok=True)
    log = []
    t0 = time.time()
    with Pool(args.workers) as pool:
        best = score(pool, args.controller, params)
        log.append({"pass": 0, "param": None, "mult": 1.0, "score": best, "params": params})
        print(f"start: {best[1]} wins, pos {best[2]:.3f}")
        for p in range(1, args.passes + 1):
            for key in keys:
                base = params
                for m in MULTIPLIERS:
                    if m == 1.0:
                        continue
                    cand = scale(base, key, m)
                    s = score(pool, args.controller, cand)
                    log.append({"pass": p, "param": key, "mult": m, "score": s, "params": cand})
                    if s[0] > best[0]:
                        best, params = s, cand
                print(f"pass {p} {key:10s} -> {best[1]} wins, pos {best[2]:.3f}  ({time.time() - t0:.0f} s)")
    result = {
        "controller": args.controller,
        "search_seeds": [SEARCH_SEEDS.start, SEARCH_SEEDS.stop - 1],
        "scenarios": list(SCENARIOS),
        "multipliers": MULTIPLIERS,
        "best_score": best,
        "best_params": params,
        "candidates": log,
    }
    (out / f"{args.controller}.json").write_text(json.dumps(result, indent=1))
    print(json.dumps(params, indent=1))


if __name__ == "__main__":
    main()
