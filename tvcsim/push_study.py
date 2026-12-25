"""What would it take for RK-1 to survive a harder push? Tuning seeds only.

Each variant changes one thing about the vehicle or the controller (some combine several). All fly the same
tuned PID gains (results/tuning/PID.json); the PID is designed with the variant's own inertia and lever arm,
so it scales itself to the vehicle. They are flown with pushes of fixed strength, and on the seven benchmark
scenarios to see what else a change costs or gains. The held-out benchmark seeds are never used here.

    uv run python -m tvcsim.push_study          # writes results/push_study/ (a few minutes on 10 cores)
"""

from __future__ import annotations

import argparse
import json
import math
import os
from dataclasses import asdict
from multiprocessing import Pool
from pathlib import Path

import numpy as np

from tvcsim import episode
from tvcsim.control.pid import CascadedPid, PidGains
from tvcsim.scenarios import SCENARIOS, sample
from tvcsim.vehicle import Vehicle, load_vehicle

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "results" / "push_study"
EVAL_SEEDS = range(40, 100)
FORCES_N = (1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 3.0)

# Battery and strap (hardware/rk1/parts.json) moved from the battery plate to above the top plate.
BATTERY_KG, BATTERY_Z, BATTERY_RISE = 0.189, 0.118, 0.196  # mass; height above the pivot now; move (m)


def battery_on_top(v: Vehicle) -> tuple[Vehicle, float]:
    """The vehicle with the battery on top, and the push arm to the same physical point on the stack."""
    rise = BATTERY_KG * BATTERY_RISE / v.mass  # the CoM moves up
    z = BATTERY_Z - v.lever_arm  # battery height above the CoM before the move
    inertia = v.inertia_lateral + BATTERY_KG * ((z + BATTERY_RISE) ** 2 - z**2) - v.mass * rise**2
    return v.with_changes(com_height=v.com_height + rise, inertia_lateral=inertia), 0.3 - rise


# name: (what it is, gimbal limit in deg, thrust factor, battery on top, thrust boost while recovering)
VARIANTS: dict[str, tuple[str, float | None, float, bool, bool]] = {
    "baseline": ("RK-1 as drawn", None, 1.0, False, False),
    "boost": ("Software only: raise thrust while recovering", None, 1.0, False, True),
    "gimbal9": ("Gimbal travel 9 deg", 9.0, 1.0, False, False),
    "gimbal12": ("Gimbal travel 12 deg", 12.0, 1.0, False, False),
    "thrust_boost": ("30 % more thrust, used while recovering", None, 1.3, False, True),
    "battery": ("Battery moved to the top", None, 1.0, True, False),
    "battery_gimbal9": ("Battery on top and 9 deg", 9.0, 1.0, True, False),
    "battery_gimbal9_boost": ("Battery on top, 9 deg and thrust boost", 9.0, 1.0, True, True),
}


class BoostedPid(CascadedPid):
    """The PID, but while it is badly upset it holds at least full thrust, which multiplies gimbal torque."""

    TILT, RATE = math.radians(10.0), 1.2  # rad, rad/s: estimates beyond these count as upset

    def act(self, est, ref):
        cmd = super().act(est, ref)
        if np.linalg.norm(est.tilt) > self.TILT or np.linalg.norm(est.rate[:2]) > self.RATE:
            k = 1 - math.exp(-self.dt / self.v.thrust_time_constant)
            self.s.thrust_model += k * (self.v.thrust_max - cmd.thrust)
            cmd.thrust = self.v.thrust_max
        return cmd


def build(name: str) -> tuple[Vehicle, float, type[CascadedPid]]:
    _, gimbal_deg, thrust, on_top, boost = VARIANTS[name]
    v, arm = load_vehicle(), 0.3
    if on_top:
        v, arm = battery_on_top(v)
    if gimbal_deg:
        v = v.with_changes(gimbal_limit=math.radians(gimbal_deg))
    return v.with_changes(thrust_max=v.thrust_max * thrust), arm, BoostedPid if boost else CascadedPid


def _episode(job) -> bool:
    name, params, scenario, seed, force = job
    v, arm, cls = build(name)
    episode.PUSH_ARM = arm
    case = sample(scenario, seed, v)
    if force is not None:
        case.push_force *= force / np.linalg.norm(case.push_force)
    return episode.run_episode(cls(v, PidGains(**params)), case, v).success


def evaluate(pool: Pool, name: str, params: dict) -> dict:
    by_force = {}
    for f in FORCES_N:
        by_force[f] = float(np.mean(pool.map(_episode, [(name, params, "push", k, f) for k in EVAL_SEEDS], 4)))
    by_scenario = {
        s: float(np.mean(pool.map(_episode, [(name, params, s, k, None) for k in EVAL_SEEDS], 4))) for s in SCENARIOS
    }
    v, _, _ = build(name)
    return {
        "label": VARIANTS[name][0],
        "lever_arm_mm": round(1000 * v.lever_arm, 1),
        "inertia_lateral": round(v.inertia_lateral, 5),
        "gimbal_deg": round(math.degrees(v.gimbal_limit), 2),
        "thrust_max_n": round(v.thrust_max, 2),
        "push_success_by_force": by_force,
        "success_by_scenario": by_scenario,
    }


def plot(results: dict, out: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(8.5, 5.6))
    colours = ["#111111", "#2a6fdb", "#9a9a9a", "#666666", "#c9791c", "#2e9e5b", "#8a4fbf", "#c42828"]
    for (name, r), c in zip(results.items(), colours, strict=True):
        f = [float(x) for x in r["push_success_by_force"]]
        ax.plot(
            f,
            [100 * y for y in r["push_success_by_force"].values()],
            marker="o",
            color=c,
            label=r["label"],
            lw=2.4 if name == "baseline" else 1.6,
        )
    ax.axvline(2.0, color="0.7", ls="--", lw=1)
    ax.set_xlabel("push strength for 0.1 s (N)")
    ax.set_ylabel("flights that still landed (%)")
    ax.set_ylim(-3, 103)
    ax.grid(alpha=0.3)
    ax.legend(frameon=False, fontsize=8, ncol=2, loc="upper center", bbox_to_anchor=(0.5, -0.13))
    fig.tight_layout()
    fig.savefig(out, dpi=130)
    plt.close(fig)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 4) - 2))
    ap.add_argument("--variants", nargs="+", default=list(VARIANTS))
    args = ap.parse_args()
    start = asdict(PidGains(**json.loads((REPO / "results" / "tuning" / "PID.json").read_text())["best_params"]))
    OUT.mkdir(parents=True, exist_ok=True)
    results = {}
    with Pool(args.workers) as pool:
        for name in args.variants:
            results[name] = evaluate(pool, name, start)
            r = results[name]
            print(name, r["push_success_by_force"], r["success_by_scenario"], flush=True)
            (OUT / "summary.json").write_text(
                json.dumps({"eval_seeds": [EVAL_SEEDS[0], EVAL_SEEDS[-1]], "variants": results}, indent=1)
            )
    if len(results) == len(VARIANTS):
        plot(results, OUT / "push.png")


if __name__ == "__main__":
    main()
