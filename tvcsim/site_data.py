"""Collect the results the website shows into one file.

    uv run python -m tvcsim.site_data      # writes web/data/results.json

Every number on web/results.html comes from this file, and every number in it is copied from a
results file written by a script in this repo (named in "sources"). Nothing is computed here
beyond selecting and rounding.
"""

from __future__ import annotations

import csv
import json
import math
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "web" / "data" / "results.json"
CELL_KEYS = (
    "scenario",
    "controller",
    "n",
    "success",
    "ci_lo",
    "ci_hi",
    "hold_tilt_rms_deg",
    "hold_pos_rms",
    "landing_error",
    "touchdown_vz",
    "gimbal_rms_deg",
    "saturation_frac",
    "recovered_frac",
    "failures",
)


def _json(path: Path):
    return json.loads(path.read_text()) if path.exists() else None


def _round(x, sig=4):
    """Round floats to `sig` significant figures (tiny validation errors must not become 0)."""
    if isinstance(x, float):
        return float(f"{x:.{sig}g}") if math.isfinite(x) else None
    if isinstance(x, dict):
        return {k: _round(v, sig) for k, v in x.items()}
    if isinstance(x, list):
        return [_round(v, sig) for v in x]
    return x


def _cells(summary) -> list[dict] | None:
    if summary is None:
        return None
    return [{k: c[k] for k in CELL_KEYS if k in c} for c in summary["cells"]]


def _curves() -> dict:
    out: dict = {}
    for f in sorted((REPO / "results" / "ppo").glob("*/seed*/curve.csv")):
        with open(f) as fh:
            rows = list(csv.DictReader(fh))
        cond, seed = f.parent.parent.name, f.parent.name.removeprefix("seed")
        out.setdefault(cond, {})[seed] = {
            "step": [int(r["step"]) for r in rows],
            "success": [float(r["success_rate"]) for r in rows],
            "return": [float(r["mean_return"]) for r in rows],
        }
    return out


def _runs() -> list[dict]:
    runs = []
    for f in sorted((REPO / "results" / "ppo").glob("*/seed*/meta.json")):
        m = json.loads(f.read_text())
        runs.append(
            {
                k: m.get(k)
                for k in (
                    "condition",
                    "seed",
                    "timesteps",
                    "wall_seconds",
                    "steps_per_second",
                    "stopped_by_time_limit",
                    "final_training_success",
                )
            }
        )
    return runs


def _examples() -> list[dict]:
    out = []
    for f in sorted((REPO / "results" / "test").glob("example_*.png")):
        stem = f.stem.removeprefix("example_")
        with_ppo = stem.startswith("ppo_")
        scenario, seed = stem.removeprefix("ppo_").rsplit("_", 1)
        who = "PID, LQR and PPO" if with_ppo else "PID and LQR"
        out.append(
            {
                "path": str(f.relative_to(REPO)),
                "caption": f"{scenario.replace('_', ' ')}, held-out seed {seed}: one case, flown by {who}",
                "with_ppo": with_ppo,
            }
        )
    out.sort(key=lambda e: not e["with_ppo"])
    return out


def _flight_code() -> dict | None:
    """The C port's agreement with Python and the supervisor's record (results/sil/summary.json)."""
    sil = _json(REPO / "results" / "sil" / "summary.json")
    if sil is None:
        return None
    rec, cl = sil["recorded"], sil["closed_loop"]
    return {
        "tolerance": sil["tolerance"],
        "worst": {k: max(r[k] for r in rec) for k in sil["tolerance"]},
        "recorded_episodes": len(rec),
        "episodes": cl["episodes"],
        "same_outcome": cl["same_outcome"],
        "supervisor": cl["supervisor"],
        "state_bytes": sil.get("state_bytes"),
    }


def build() -> dict:
    r = REPO / "results"
    data = {
        "sources": {
            "held_out": "results/test/summary.json (uv run python -m tvcsim.evaluate --split test ...)",
            "tuning": "results/ppo/tune/summary.json (tuning seeds 0-99)",
            "stress": "results/stress/summary.json (uv run python -m tvcsim.stress)",
            "curves": "results/ppo/<condition>/seed<k>/curve.csv (uv run python -m tvcsim.rl.train)",
            "inference": "results/inference.json (uv run python -m tvcsim.inference)",
            "throughput": "results/ppo/throughput.json (uv run python -m tvcsim.rl.bench)",
            "validation": "results/validation.json (uv run python -m tvcsim.validation)",
            "totals": "results/test/paired.json (uv run python -m tvcsim.stats)",
            "video": "media/push_side_by_side.json (MUJOCO_GL=egl uv run python -m tvcsim.video)",
            "flight_code": "results/sil/summary.json (uv run python -m tvcsim.sil)",
        },
        "held_out": _cells(_json(r / "test" / "summary.json")),
        "tuning": _cells(_json(r / "ppo" / "tune" / "summary.json")),
        "stress": _json(r / "stress" / "summary.json"),
        "curves": _curves(),
        "runs": _runs(),
        "selected": _json(r / "ppo" / "selected.json"),
        "inference": _json(r / "inference.json"),
        "throughput": _json(r / "ppo" / "throughput.json"),
        "examples": _examples(),
        "validation": _json(r / "validation.json"),
        "totals": (_json(r / "test" / "paired.json") or {}).get("totals"),
        "video": _json(REPO / "media" / "push_side_by_side.json"),
        "flight_code": _flight_code(),
    }
    return _round(data)


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(build(), separators=(",", ":")))
    print(f"wrote {OUT} ({OUT.stat().st_size / 1e3:.0f} kB)")


if __name__ == "__main__":
    main()
