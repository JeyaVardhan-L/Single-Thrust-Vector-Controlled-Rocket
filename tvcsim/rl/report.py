"""Phase 3 summary: every run on the tuning seeds, with and without domain randomisation, and the
selected policy's failure cases.

    uv run python -m tvcsim.rl.report      # writes results/ppo/summary.md and results/ppo/failure_*.png

Reads results/ppo/tune/episodes.csv (tuning seeds 0-99 only) and results/ppo/*/seed*/meta.json.
Example failures are picked by a fixed rule: for each scenario, the lowest tuning seed where the
selected policy fails and PID succeeds.
"""

from __future__ import annotations

import json

import numpy as np

from tvcsim.evaluate import load_rows, wilson
from tvcsim.plot_episode import plot as plot_episode
from tvcsim.rl.train import RESULTS
from tvcsim.scenarios import SCENARIOS


def main() -> None:
    rows = load_rows(RESULTS / "tune" / "episodes.csv")
    sel = json.loads((RESULTS / "selected.json").read_text())
    chosen = f"PPO-{sel['condition']}-s{sel['seed']}"
    ctrls = sorted({r["controller"] for r in rows}, key=lambda c: (c.startswith("PPO"), c))
    ok = {(r["controller"], r["scenario"], r["seed"]): r["success"] for r in rows}
    seeds = sorted({r["seed"] for r in rows})

    def rate(c, s):
        v = [ok[c, s, k] for k in seeds]
        return sum(v), len(v)

    out = [
        "# PPO on the tuning seeds",
        "",
        "Written by `uv run python -m tvcsim.rl.report`. Tuning seeds 0 to 99 only;",
        "the held-out seeds are not used in Phase 3. Success rate per scenario (100 episodes each).",
        "",
    ]
    out.append("| Controller | " + " | ".join(SCENARIOS) + " | all (700) |")
    out.append("|---" * (len(SCENARIOS) + 2) + "|")
    for c in ctrls:
        cells, tot = [], 0
        for s in SCENARIOS:
            k, n = rate(c, s)
            tot += k
            cells.append(f"{100 * k / n:.0f}")
        lo, hi = wilson(tot, 700)
        name = f"**{c}** (selected)" if c == chosen else c
        out.append(f"| {name} | " + " | ".join(cells) + f" | {100 * tot / 700:.1f} [{100 * lo:.1f}, {100 * hi:.1f}] |")

    out += [
        "",
        "## With and without domain randomisation",
        "",
        "Mean over the three seeds of each condition, success in percentage points. The randomised policies",
        "continue from the nominal ones, so they have also had 4 M more training steps.",
        "",
        "| Scenario | nominal only (mean, min to max) | with randomisation (mean, min to max) | difference |",
        "|---|---|---|---|",
    ]
    for s in [*SCENARIOS, "all"]:
        vals = {}
        for cond in ("nominal", "dr"):
            per = []
            for seed in (0, 1, 2):
                c = f"PPO-{cond}-s{seed}"
                if s == "all":
                    per.append(100 * sum(rate(c, x)[0] for x in SCENARIOS) / 700)
                else:
                    per.append(100 * rate(c, s)[0] / 100)
            vals[cond] = per
        n, d = vals["nominal"], vals["dr"]
        out.append(
            f"| {s} | {np.mean(n):.1f} ({min(n):.0f} to {max(n):.0f}) | {np.mean(d):.1f} ({min(d):.0f} to "
            f"{max(d):.0f}) | {np.mean(d) - np.mean(n):+.1f} |"
        )

    out += [
        "",
        f"## Failure modes of the selected policy ({chosen})",
        "",
        "| Scenario | Failures | Main reasons |",
        "|---|---|---|",
    ]
    for s in SCENARIOS:
        fails: dict[str, int] = {}
        for r in rows:
            if r["controller"] == chosen and r["scenario"] == s and not r["success"]:
                fails[r["failure"]] = fails.get(r["failure"], 0) + 1
        top = ", ".join(f"{k} ({v})" for k, v in sorted(fails.items(), key=lambda kv: -kv[1]))
        out.append(f"| {s} | {sum(fails.values())} | {top} |")

    out += [
        "",
        "## Example failures",
        "",
        "For each scenario, the lowest tuning seed where the selected policy fails",
        "and PID succeeds, flown by both.",
        "",
    ]
    for s in SCENARIOS:
        seed = next((k for k in seeds if not ok[chosen, s, k] and ok["PID", s, k]), None)
        if seed is None:
            continue
        name = f"failure_{s}_{seed}.png"
        lines = plot_episode(s, seed, ["PID", chosen], RESULTS / name)
        out.append(f"- [{s}, seed {seed}]({name}): " + "; ".join(lines))
    (RESULTS / "summary.md").write_text("\n".join(out) + "\n")
    print("\n".join(out))


if __name__ == "__main__":
    main()
