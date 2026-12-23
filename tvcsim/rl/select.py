"""Pick the PPO policy for the held-out benchmark, using tuning seeds only.

    uv run python -m tvcsim.evaluate --split tune --controllers PID LQR PPO-nominal-s0 ... --out results/ppo/tune
    uv run python -m tvcsim.rl.select        # writes results/ppo/selected.json

Rule (fixed before looking at any held-out result): the run with the most successes over all
seven scenarios on tuning seeds 0 to 99; ties go to the lower seed, then to "dr".
"""

from __future__ import annotations

import json

from tvcsim.rl.train import RESULTS


def select(summary_path=RESULTS / "tune" / "summary.json") -> dict:
    cells = json.loads(summary_path.read_text())["cells"]
    totals: dict[str, dict] = {}
    for c in cells:
        if not c["controller"].startswith("PPO-"):
            continue
        t = totals.setdefault(c["controller"], {"successes": 0, "episodes": 0})
        t["successes"] += round(c["success"] * c["n"])
        t["episodes"] += c["n"]

    def key(name: str):
        _, condition, s = name.split("-")
        return (-totals[name]["successes"], int(s.removeprefix("s")), condition != "dr")

    best = min(totals, key=key)
    _, condition, s = best.split("-")
    out = {
        "condition": condition,
        "seed": int(s.removeprefix("s")),
        "rule": "most tuning-seed successes over all scenarios; ties to lower seed, then dr",
        "tuning_totals": totals,
    }
    (RESULTS / "selected.json").write_text(json.dumps(out, indent=1))
    return out


if __name__ == "__main__":
    print(json.dumps(select(), indent=1))
