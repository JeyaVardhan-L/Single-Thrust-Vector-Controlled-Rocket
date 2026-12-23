"""Success rate against the size of each scenario's disturbance, from an evaluation run.

Re-draws every case from its seed (cases are deterministic) and bins the episodes in
results/<split>/episodes.csv by the parameter that scenario varies.

    uv run python -m tvcsim.breakdown --split test     # writes results/test/breakdown.md

tvcsim.evaluate also writes it at the end of every run.
"""

from __future__ import annotations

import argparse
import csv
from pathlib import Path

import numpy as np

from tvcsim.evaluate import wilson
from tvcsim.scenarios import sample
from tvcsim.vehicle import load_vehicle

REPO = Path(__file__).resolve().parents[1]


def _param(scenario: str, seed: int, nominal) -> tuple[str, float] | None:
    c = sample(scenario, seed, nominal)
    if scenario == "initial_tilt":
        return "initial tilt (deg)", float(np.degrees(np.linalg.norm(c.tilt0)))
    if scenario == "push":
        return "push force (N)", float(np.linalg.norm(c.push_force))
    if scenario == "wind":
        return "steady wind (m/s)", float(np.linalg.norm(c.wind_steady))
    if scenario == "sensor_noise":
        return "noise scale (x datasheet)", c.noise_scale
    if scenario == "slow_servo":
        return "servo time constant (ms)", c.vehicle.gimbal_time_constant * 1e3
    if scenario == "mass_error":
        return "mass (kg)", c.vehicle.mass
    return None


def breakdown(rows: list[dict], bins: int = 4) -> str:
    v = load_vehicle()
    out = []
    scenarios = [s for s in dict.fromkeys(r["scenario"] for r in rows) if s != "nominal"]
    controllers = sorted({r["controller"] for r in rows})
    for s in scenarios:
        seeds = sorted({int(r["seed"]) for r in rows if r["scenario"] == s})
        info = {k: _param(s, k, v) for k in seeds}
        label = next(iter(info.values()))[0]
        vals = np.array([info[k][1] for k in seeds])
        edges = np.quantile(vals, np.linspace(0, 1, bins + 1))
        out.append(f"### {s}: success by {label}\n")
        out.append("| " + label + " | n | " + " | ".join(controllers) + " |")
        out.append("|---|---|" + "---|" * len(controllers))
        for i in range(bins):
            lo, hi = edges[i], edges[i + 1]
            in_bin = {k for k in seeds if lo <= info[k][1] <= hi and (i == bins - 1 or info[k][1] < hi)}
            cells = []
            for c in controllers:
                rs = [r for r in rows if r["scenario"] == s and r["controller"] == c and int(r["seed"]) in in_bin]
                k = sum(str(r["success"]) == "True" for r in rs)
                a, b = wilson(k, len(rs))
                cells.append(f"{k / max(len(rs), 1):.0%} [{a:.0%}, {b:.0%}]")
            out.append(f"| {lo:.3g} to {hi:.3g} | {len(in_bin)} | " + " | ".join(cells) + " |")
        out.append("")
    return "\n".join(out) + "\n"


HEADER = "# Success by disturbance size\n\nQuartile bins of each scenario's main parameter; 95 % Wilson intervals.\n\n"


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--split", choices=["tune", "test"], default="test")
    args = ap.parse_args()
    d = REPO / "results" / args.split
    with open(d / "episodes.csv") as f:
        rows = list(csv.DictReader(f))
    text = HEADER + breakdown(rows)
    (d / "breakdown.md").write_text(text)
    print(text)


if __name__ == "__main__":
    main()
