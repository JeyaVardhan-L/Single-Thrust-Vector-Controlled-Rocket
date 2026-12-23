"""Paired comparisons between controllers on the same held-out cases.

    uv run python -m tvcsim.stats      # reads results/test/episodes.csv, writes results/test/paired.md

Every controller flies the same (scenario, seed) cases, so the right comparison is paired: count
the cases one controller lands and the other does not. For each scenario and each pair:

- difference in success rate, with a 95 % interval from a paired bootstrap over seeds (10 000
  resamples, fixed seed), and
- the exact McNemar test: under "no difference", the discordant cases split 50/50, so the
  two-sided p-value is a binomial tail on the smaller discordant count.

Seven scenarios times two pairs is 14 tests. A Holm correction is applied within each pair of
controllers (7 tests) and the adjusted p-value is reported next to the raw one.
"""

from __future__ import annotations

import csv
import json
from math import comb
from pathlib import Path

import numpy as np

from tvcsim.scenarios import SCENARIOS

REPO = Path(__file__).resolve().parents[1]
BOOTSTRAP = 10_000


def mcnemar_exact(b: int, c: int) -> float:
    """Two-sided exact McNemar p-value for b and c discordant pairs."""
    n = b + c
    if n == 0:
        return 1.0
    k = min(b, c)
    tail = sum(comb(n, i) for i in range(k + 1)) / 2**n
    return min(1.0, 2 * tail)


def paired_bootstrap_ci(a: np.ndarray, b: np.ndarray, rng: np.random.Generator, level: float = 0.95):
    """Interval for mean(a) - mean(b) when a[i] and b[i] are the same case."""
    d = a.astype(float) - b.astype(float)
    idx = rng.integers(0, len(d), (BOOTSTRAP, len(d)))
    means = d[idx].mean(axis=1)
    lo, hi = np.quantile(means, [(1 - level) / 2, (1 + level) / 2])
    return float(lo), float(hi)


def holm(pvalues: list[float]) -> list[float]:
    """Holm step-down adjusted p-values (same order as the input)."""
    m = len(pvalues)
    order = sorted(range(m), key=lambda i: pvalues[i])
    adj, running = [0.0] * m, 0.0
    for rank, i in enumerate(order):
        running = max(running, (m - rank) * pvalues[i])
        adj[i] = min(1.0, running)
    return adj


def load(path: Path) -> dict[tuple[str, str], dict[int, bool]]:
    out: dict[tuple[str, str], dict[int, bool]] = {}
    with open(path) as f:
        for r in csv.DictReader(f):
            out.setdefault((r["controller"], r["scenario"]), {})[int(r["seed"])] = r["success"] == "True"
    return out


def compare(results: dict, a: str, b: str, rng: np.random.Generator) -> list[dict]:
    rows = []
    for s in SCENARIOS:
        if (a, s) not in results or (b, s) not in results:
            continue
        seeds = sorted(set(results[a, s]) & set(results[b, s]))
        x = np.array([results[a, s][k] for k in seeds])
        y = np.array([results[b, s][k] for k in seeds])
        only_a, only_b = int(np.sum(x & ~y)), int(np.sum(~x & y))
        lo, hi = paired_bootstrap_ci(x, y, rng)
        rows.append(
            {
                "scenario": s,
                "a": a,
                "b": b,
                "n": len(seeds),
                "diff": float(x.mean() - y.mean()),
                "ci": (lo, hi),
                "only_a": only_a,
                "only_b": only_b,
                "p": mcnemar_exact(only_a, only_b),
            }
        )
    for r, p in zip(rows, holm([r["p"] for r in rows]), strict=True):
        r["p_holm"] = p
    return rows


def markdown(rows: list[dict]) -> str:
    out = [
        "# Paired comparison on the held-out seeds",
        "",
        "Written by `uv run python -m tvcsim.stats` from `episodes.csv`. Each row compares two controllers on the same",
        "cases. `A only` / `B only`: cases one landed and the other did not. Interval: paired bootstrap (10 000",
        "resamples, seed 0). p: exact McNemar; Holm-adjusted within each controller pair.",
        "",
        "| Scenario | A | B | Success A − B | 95 % interval | A only | B only | p | p (Holm) |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        out.append(
            f"| {r['scenario']} | {r['a']} | {r['b']} | {100 * r['diff']:+.1f} pts | "
            f"[{100 * r['ci'][0]:+.1f}, {100 * r['ci'][1]:+.1f}] | {r['only_a']} | {r['only_b']} | "
            f"{r['p']:.2g} | {r['p_holm']:.2g} |"
        )
    return "\n".join(out) + "\n"


def totals(results: dict) -> list[dict]:
    """Success over all scenarios per controller, with a 95 % Wilson interval."""
    from tvcsim.evaluate import wilson

    out = []
    for c in sorted({c for c, _ in results}):
        v = [ok for (cc, _), seeds in results.items() if cc == c for ok in seeds.values()]
        lo, hi = wilson(sum(v), len(v))
        out.append({"controller": c, "successes": sum(v), "n": len(v), "rate": sum(v) / len(v), "ci": (lo, hi)})
    return out


def totals_markdown(tot: list[dict]) -> str:
    out = [
        "",
        "## All scenarios together",
        "",
        "| Controller | Landed | Success (95 % Wilson interval) |",
        "|---|---|---|",
    ]
    for t in tot:
        out.append(
            f"| {t['controller']} | {t['successes']} / {t['n']} | {100 * t['rate']:.1f} % "
            f"[{100 * t['ci'][0]:.1f}, {100 * t['ci'][1]:.1f}] |"
        )
    return "\n".join(out) + "\n"


def main() -> None:
    import argparse

    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dir", type=Path, default=REPO / "results" / "test")
    ap.add_argument("--learned", default="PPO")
    args = ap.parse_args()
    results = load(args.dir / "episodes.csv")
    rng = np.random.default_rng(0)
    rows = []
    for other in ("PID", "LQR"):
        rows += compare(results, args.learned, other, rng)
    tot = totals(results)
    text = markdown(rows) + totals_markdown(tot)
    (args.dir / "paired.md").write_text(text)
    (args.dir / "paired.json").write_text(json.dumps({"pairs": rows, "totals": tot}, indent=1))
    print(text)


if __name__ == "__main__":
    main()
